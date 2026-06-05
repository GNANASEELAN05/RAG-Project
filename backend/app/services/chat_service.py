import logging
from typing import List, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.services.search_service import hybrid_search
from app.services.llm_service import generate_answer, generate_standalone_query, classify_intent, generate_chit_chat_response, grade_retrieved_documents, grade_answer_faithfulness
from app.models.document import Document
from app.services.evaluation_service import evaluate_and_log_chat

logger = logging.getLogger(__name__)

async def process_chat_query(
    db: AsyncSession,
    vector_db: AsyncSession,
    document_ids: List[str],
    query: str,
    history: List[Dict[str, str]] = None,
    top_k: int = 5,
    temperature: float = 0.7,
    system_prompt: str = None,
    filters: Dict[str, Any] = None,
    project_id: str = None
) -> Dict[str, Any]:
    """
    Process a chat query using hybrid retrieval and OpenAI generation.
    """
    # 0. Classify query intent and route
    intent = await classify_intent(query, history)
    logger.info(f"Classified query intent: '{intent}' for query: '{query}'")

    if intent == "CHIT_CHAT":
        answer = await generate_chit_chat_response(query, history)
        return {
            "success": True,
            "answer": answer,
            "sources": []
        }

    if intent == "GENERAL_KNOWLEDGE":
        # Bypass RAG search and answer directly using general knowledge
        gen_prompt = (system_prompt or "") + "\nNote: This is a general knowledge question. You are permitted to answer it fully using your external knowledge."
        answer = await generate_answer(query, [], history, temperature=temperature, custom_system_prompt=gen_prompt)
        return {
            "success": True,
            "answer": answer,
            "sources": []
        }

    # Extract standalone keywords from conversation history
    standalone_query = await generate_standalone_query(query, history)
    logger.info(f"Original query: '{query}', Standalone query: '{standalone_query}'")

    # Real-time database sync prior to hybrid search
    if document_ids:
        import uuid
        import hashlib
        import asyncio
        from sqlalchemy import delete
        from app.services.database_extractor import extract_database_to_text
        from app.services.chunking_service import chunk_text
        from app.services.embedding_service import get_embedding
        from app.models.vector_chunk import DocumentChunk

        # Convert string IDs to UUIDs
        uuid_list = []
        for d_id in document_ids:
            try:
                uuid_list.append(uuid.UUID(d_id))
            except ValueError:
                pass

        if uuid_list:
            stmt = select(Document).where(
                Document.id.in_(uuid_list),
                Document.db_url.isnot(None),
                Document.db_url != ""
            )
            result = await db.execute(stmt)
            db_docs = result.scalars().all()

            for db_doc in db_docs:
                try:
                    logger.info(f"Checking for real-time updates for database document: {db_doc.file_name} (ID: {db_doc.id})")
                    # Extract the latest text from the database
                    extracted_text = await asyncio.to_thread(
                        extract_database_to_text,
                        db_doc.db_url,
                        db_doc.db_username,
                        db_doc.db_password,
                        db_doc.db_specific_table
                    )
                    
                    # Compute hash of the latest text
                    text_hash = hashlib.sha256(extracted_text.encode('utf-8')).hexdigest()
                    
                    # If it has changed (or was never set), update the vector cache
                    if db_doc.db_hash != text_hash:
                        logger.info(f"Database contents changed. Re-embedding {db_doc.file_name}...")
                        
                        # Generate new chunks
                        chunks = chunk_text(extracted_text, document_name=db_doc.file_name)
                        
                        # Fetch new embeddings
                        semaphore = asyncio.Semaphore(2)
                        from datetime import datetime
                        tenant_id_str = str(db_doc.tenant_id)
                        project_id_str = str(db_doc.project_id)
                        timestamp_str = db_doc.created_at.isoformat() if hasattr(db_doc, "created_at") and db_doc.created_at else datetime.utcnow().isoformat()
                        
                        async def fetch_embedding_and_create_chunk(i, chunk_text_content):
                            async with semaphore:
                                embedding = await get_embedding(chunk_text_content)
                                return DocumentChunk(
                                    document_id=db_doc.id,
                                    content=chunk_text_content,
                                    chunk_index=i,
                                    metadata_json={
                                        "source": db_doc.file_name,
                                        "chunk_index": i,
                                        "document_type": "database",
                                        "source_id": str(db_doc.id),
                                        "project_id": project_id_str,
                                        "tenant_id": tenant_id_str,
                                        "timestamp": timestamp_str
                                    },
                                    embedding=embedding
                                )
                        
                        tasks = [fetch_embedding_and_create_chunk(i, c) for i, c in enumerate(chunks)]
                        new_chunks = []
                        if tasks:
                            new_chunks = await asyncio.gather(*tasks)
                        
                        # Delete old chunks and insert new ones
                        await vector_db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == db_doc.id))
                        if new_chunks:
                            vector_db.add_all(new_chunks)
                        await vector_db.commit()
                        
                        # Update the Document record with new size and hash
                        db_doc.db_hash = text_hash
                        db_doc.file_size = len(extracted_text.encode('utf-8'))
                        db.add(db_doc)
                        await db.commit()
                        logger.info(f"Successfully updated database document {db_doc.id} chunks in real-time.")
                    else:
                        logger.info(f"Database contents for {db_doc.file_name} are unchanged. Skipping re-embedding.")
                except Exception as e:
                    logger.error(f"Error syncing database document {db_doc.id} in real-time: {str(e)}", exc_info=True)

    # 1. Perform hybrid retrieval
    retrieved_chunks = await hybrid_search(vector_db, document_ids, standalone_query, limit=top_k, filters=filters)
    
    # 1b. Self-grade retrieved chunks and apply retriever auto-correction loop
    relevant_chunks = await grade_retrieved_documents(query, retrieved_chunks)
    
    # If the number of relevant chunks is low (less than 2) and we retrieved something, trigger correction loop
    if len(relevant_chunks) < 2 and len(retrieved_chunks) > 0:
        logger.info(f"Retrieve confidence low (only {len(relevant_chunks)} relevant). Triggering retrieve auto-correction...")
        expanded_limit = max(top_k * 2, 10)
        # Re-query using original text instead of standalone keyword rewrite to maximize recall
        retrieved_chunks = await hybrid_search(vector_db, document_ids, query, limit=expanded_limit, filters=filters)
        relevant_chunks = await grade_retrieved_documents(query, retrieved_chunks)
        
    final_retrieved = relevant_chunks if relevant_chunks else retrieved_chunks
    
    # 2. Fetch document names for the retrieved chunks
    doc_id_to_name = {}
    doc_ids_to_fetch = list(set([chunk["doc_id"] for chunk in final_retrieved]))
    
    if doc_ids_to_fetch:
        stmt = select(Document.id, Document.file_name).where(Document.id.in_(doc_ids_to_fetch))
        result = await db.execute(stmt)
        for row in result.all():
            doc_id_to_name[str(row.id)] = row.file_name

    # 3. Format context chunks and prepare sources payload
    context_chunks = []
    sources = []
    
    for chunk in final_retrieved:
        doc_name = doc_id_to_name.get(chunk["doc_id"], "Unknown Document")
        context_chunks.append({
            "content": chunk["content"],
            "doc_name": doc_name
        })
        
        sources.append({
            "chunk_id": chunk["chunk_id"],
            "doc_id": chunk["doc_id"],
            "doc_name": doc_name,
            "chunk_index": chunk.get("chunk_index", 0)
        })

    # 4. Generate answer using LLM
    answer = await generate_answer(query, context_chunks, history, temperature=temperature, custom_system_prompt=system_prompt)
    
    # 4b. Self-grade generated answer and apply generator self-correction loop
    # Only grade faithfulness if there is no custom system prompt set.
    # If a custom system prompt is active, we bypass self-grading to let the custom rules control the output directly.
    if not system_prompt or not system_prompt.strip():
        max_retries = 2
        for attempt in range(max_retries):
            is_faithful = await grade_answer_faithfulness(query, context_chunks, answer)
            if is_faithful:
                break
            logger.warning(f"Hallucination detected in generated answer (Attempt {attempt+1}/{max_retries})! Retrying generation with self-correction...")
            corrective_prompt = "\n\nCRITICAL: Your previous response contained claims/facts NOT supported by the retrieved document CONTEXT. You MUST rewrite the answer and ensure EVERY SINGLE claim is strictly grounded in the provided CONTEXT. Do not include any external assumptions or details."
            answer = await generate_answer(query, context_chunks, history, temperature=temperature, custom_system_prompt=corrective_prompt)
        
    # 5. Trigger RAG pipeline evaluation in the background (asynchronous, non-blocking)
    if project_id and intent not in ["CHIT_CHAT", "GENERAL_KNOWLEDGE"]:
        import asyncio
        asyncio.create_task(evaluate_and_log_chat(query, answer, context_chunks, project_id))

    return {
        "success": True,
        "answer": answer,
        "sources": sources
    }
