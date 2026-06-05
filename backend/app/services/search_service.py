import hashlib
import logging
import string
from typing import List, Dict, Any
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.vector_chunk import DocumentChunk
from app.services.embedding_service import get_embedding

logger = logging.getLogger(__name__)

def get_filter_conditions(filters: Dict[str, Any]) -> List[Any]:
    """
    Parse a dictionary of filters and return SQLAlchemy conditions to query
    against the metadata_json JSONB field.
    """
    conditions = []
    if not filters:
        return conditions
        
    if "document_type" in filters and filters["document_type"]:
        doc_type = filters["document_type"]
        if isinstance(doc_type, list):
            conditions.append(DocumentChunk.metadata_json['document_type'].astext.in_(doc_type))
        else:
            conditions.append(DocumentChunk.metadata_json['document_type'].astext == str(doc_type))
            
    if "source_id" in filters and filters["source_id"]:
        source_id = filters["source_id"]
        if isinstance(source_id, list):
            conditions.append(DocumentChunk.metadata_json['source_id'].astext.in_([str(sid) for sid in source_id]))
        else:
            conditions.append(DocumentChunk.metadata_json['source_id'].astext == str(source_id))
            
    if "timestamp_start" in filters and filters["timestamp_start"]:
        conditions.append(DocumentChunk.metadata_json['timestamp'].astext >= str(filters["timestamp_start"]))
        
    if "timestamp_end" in filters and filters["timestamp_end"]:
        conditions.append(DocumentChunk.metadata_json['timestamp'].astext <= str(filters["timestamp_end"]))
        
    if "source" in filters and filters["source"]:
        conditions.append(DocumentChunk.metadata_json['source'].astext == str(filters["source"]))
        
    return conditions

async def keyword_search(vector_db: AsyncSession, document_ids: List[str], query: str, limit: int = 5, filters: Dict[str, Any] = None) -> List[DocumentChunk]:
    if not document_ids or not query.strip():
        return []
        
    import math
    import collections
    import string
    
    stop_words = {"a", "an", "the", "and", "or", "but", "is", "are", "was", "were", "what", "how", "why", "when", "where", "who", "explain", "describe", "tell", "me", "about", "can", "you", "please", "in", "on", "at", "to", "for", "with", "by", "of", "it", "its", "they", "them", "their", "this", "that", "these", "those"}
    
    query_clean = query.translate(str.maketrans('', '', string.punctuation))
    raw_terms = [term.strip().lower() for term in query_clean.split() if term.strip()]
    terms = [term for term in raw_terms if term not in stop_words]
    
    if not terms:
        terms = raw_terms
        
    if not terms:
        return []

    try:
        from sqlalchemy import or_
        term_conditions = [DocumentChunk.content.ilike(f"%{term}%") for term in terms]
        
        stmt = (
            select(DocumentChunk)
            .where(DocumentChunk.document_id.in_(document_ids))
            .where(or_(*term_conditions))
        )
        
        filter_conds = get_filter_conditions(filters)
        for cond in filter_conds:
            stmt = stmt.where(cond)
            
        result = await vector_db.execute(stmt)
        candidates = list(result.scalars().all())
        
        if not candidates:
            return []
            
        def tokenize(text: str) -> List[str]:
            text_clean = text.translate(str.maketrans('', '', string.punctuation)).lower()
            return [w for w in text_clean.split() if w]
            
        corpus = []
        doc_lens = []
        for cand in candidates:
            tokens = tokenize(cand.content)
            corpus.append((cand, tokens))
            doc_lens.append(len(tokens))
            
        N = len(candidates)
        avgdl = sum(doc_lens) / N if N > 0 else 1.0
        
        df = collections.defaultdict(int)
        for cand, tokens in corpus:
            unique_tokens = set(tokens)
            for term in terms:
                if term in unique_tokens:
                    df[term] += 1
                    
        idf = {}
        for term in terms:
            n = df[term]
            idf[term] = math.log((N - n + 0.5) / (n + 0.5) + 1.0)
            
        k1 = 1.5
        b = 0.75
        
        scored_candidates = []
        for cand, tokens in corpus:
            doc_len = len(tokens)
            tf = collections.Counter(tokens)
            score = 0.0
            
            for term in terms:
                if term in tf:
                    f = tf[term]
                    numerator = f * (k1 + 1.0)
                    denominator = f + k1 * (1.0 - b + b * (doc_len / avgdl))
                    score += idf[term] * (numerator / denominator)
            
            if score > 0:
                scored_candidates.append((cand, score))
                
        scored_candidates.sort(key=lambda x: x[1], reverse=True)
        return [cand for cand, score in scored_candidates[:limit]]
        
    except Exception as e:
        logger.error(f"BM25 keyword search failed: {e}")
        return []

async def vector_search(vector_db: AsyncSession, document_ids: List[str], query: str, limit: int = 5, filters: Dict[str, Any] = None) -> List[DocumentChunk]:
    if not document_ids:
        return []
        
    import asyncio
    from app.services.llm_service import generate_hyde_document, generate_multi_queries
    
    # 1. Generate hypothetical document (HyDE) and query variations in parallel
    try:
        hyde_task = asyncio.create_task(generate_hyde_document(query))
        queries_task = asyncio.create_task(generate_multi_queries(query, count=2))
        hyde_doc, query_variations = await asyncio.gather(hyde_task, queries_task)
    except Exception as ex:
        logger.warning(f"Failed to generate query expansions (HyDE/Multi-Query): {ex}")
        hyde_doc = ""
        query_variations = []

    # Compile all search targets (original query, HyDE document, and query variations)
    all_search_texts = [query]
    if hyde_doc and hyde_doc.strip() and len(hyde_doc.strip()) > 10:
        all_search_texts.append(hyde_doc)
    for q_var in query_variations:
        if q_var.strip() and q_var.lower() != query.lower():
            all_search_texts.append(q_var)
            
    # Remove duplicate search texts
    all_search_texts = list(dict.fromkeys(all_search_texts))
    
    logger.info(f"RAG Vector Search Targets: {all_search_texts}")
    
    # 2. Get embeddings and run queries in parallel
    async def get_embedding_and_query(text: str) -> List[DocumentChunk]:
        try:
            emb = await get_embedding(text, is_query=True)
            stmt = (
                select(DocumentChunk)
                .where(DocumentChunk.document_id.in_(document_ids))
            )
            filter_conds = get_filter_conditions(filters)
            for cond in filter_conds:
                stmt = stmt.where(cond)
                
            stmt = stmt.order_by(DocumentChunk.embedding.l2_distance(emb)).limit(limit)
            res = await vector_db.execute(stmt)
            return list(res.scalars().all())
        except Exception as e:
            logger.error(f"Search failed for text '{text[:30]}...': {e}")
            return []
            
    try:
        search_tasks = [get_embedding_and_query(txt) for txt in all_search_texts]
        results_lists = await asyncio.gather(*search_tasks)
        
        # 3. Combine and de-duplicate results using Reciprocal Rank Fusion style logic
        chunk_map = {}
        for list_idx, search_list in enumerate(results_lists):
            for rank, chunk in enumerate(search_list):
                chunk_id = str(chunk.id)
                # Score is based on rank (lower rank = higher relevance)
                # We can also factor in the search target type (e.g. original query list_idx==0 gets weight)
                weight = 1.0 if list_idx == 0 else 0.85
                chunk_score = weight / (rank + 60) # Standard RRF formula constant 60
                
                if chunk_id not in chunk_map:
                    chunk_map[chunk_id] = {
                        "chunk": chunk,
                        "rrf_score": chunk_score
                    }
                else:
                    chunk_map[chunk_id]["rrf_score"] += chunk_score
                    
        # Sort chunks by rrf_score descending
        sorted_items = sorted(chunk_map.values(), key=lambda x: x["rrf_score"], reverse=True)
        return [item["chunk"] for item in sorted_items[:limit]]
        
    except Exception as e:
        logger.error(f"Vector search orchestration failed: {e}")
        return []

async def rerank_chunks(query: str, chunks: List[Dict[str, Any]], limit: int = 5) -> List[Dict[str, Any]]:
    """
    Use Gemini as a second-pass re-ranker to reorder retrieved chunks by relevance to the query.
    """
    if not chunks:
        return []
    if len(chunks) <= 1:
        return chunks[:limit]
        
    from app.services.llm_service import generate_gemini_response, should_bypass_optional_llm
    import json
    
    if should_bypass_optional_llm():
        logger.info("Bypassing LLM re-ranking due to recent rate limits.")
        return chunks[:limit]
        
    # Format chunks for the re-ranker prompt
    chunks_input = []
    for idx, chunk in enumerate(chunks):
        chunks_input.append({
            "index": idx,
            "content": chunk["content"][:300] # Pass snippet of content to save tokens
        })
        
    system_instruction = (
        "You are an expert search result re-ranker.\n"
        "Your task is to evaluate the relevance of a list of document chunks to a user's query.\n"
        "Score each chunk from 0 to 10 (where 10 is extremely relevant and directly answers the query, "
        "and 0 is completely irrelevant or noise).\n"
        "Format the output strictly as a raw JSON list of objects containing 'index' and 'score', like:\n"
        "[{\"index\": 0, \"score\": 8.5}, {\"index\": 1, \"score\": 2.0}]\n"
        "Do not output markdown code blocks. Output only raw valid JSON."
    )
    
    user_prompt = f"Query: {query}\nChunks to evaluate:\n{json.dumps(chunks_input)}"
    
    try:
        res = await generate_gemini_response(user_prompt, system_instruction)
        
        # Check for error messages first
        error_messages = [
            "Sorry, I encountered an error while communicating with the AI service.",
            "Gemini client is not configured properly."
        ]
        if any(err in res for err in error_messages):
            logger.warning("Re-ranking failed due to Gemini error. Falling back to original RRF ranking.")
            return chunks[:limit]
            
        # Clean markdown formatting if any
        clean_res = res.strip()
        if clean_res.startswith("```json"):
            clean_res = clean_res[7:]
        if clean_res.startswith("```"):
            clean_res = clean_res[3:]
        if clean_res.endswith("```"):
            clean_res = clean_res[:-3]
        clean_res = clean_res.strip()
        
        scores = json.loads(clean_res)
        # Create a map from index to score
        score_map = {item["index"]: item["score"] for item in scores if "index" in item and "score" in item}
        
        # Re-score chunks
        for idx, chunk in enumerate(chunks):
            chunk["rerank_score"] = score_map.get(idx, 0.0)
            
        # Sort chunks by rerank_score descending
        ranked_chunks = sorted(chunks, key=lambda x: x.get("rerank_score", 0.0), reverse=True)
        
        # Filter out very low scoring chunks (score < 3.0) to drop noisy results
        filtered_chunks = [c for c in ranked_chunks if c.get("rerank_score", 0.0) >= 3.0]
        
        if not filtered_chunks:
            return chunks[:limit]
            
        return filtered_chunks[:limit]
        
    except Exception as e:
        logger.error(f"Re-ranking failed: {e}. Falling back to original RRF ranking.")
        return chunks[:limit]

async def hybrid_search(vector_db: AsyncSession, document_ids: List[str], query: str, limit: int = 5, filters: Dict[str, Any] = None) -> List[Dict[str, Any]]:
    if not document_ids:
        return []
        
    # Stage 1: Fetch a larger candidate pool (e.g. limit * 3, minimum 10 candidates)
    pool_size = max(limit * 3, 10)
    
    keyword_results = await keyword_search(vector_db, document_ids, query, pool_size, filters)
    vector_results = await vector_search(vector_db, document_ids, query, pool_size, filters)
    
    combined = {}
    
    for i, chunk in enumerate(keyword_results):
        score = 0.9 - (i * 0.05)
        combined[str(chunk.id)] = {
            "chunk_id": str(chunk.id),
            "doc_id": str(chunk.document_id),
            "chunk_index": chunk.chunk_index,
            "content": chunk.content,
            "score": score,
            "search_type": "keyword"
        }
        
    for i, chunk in enumerate(vector_results):
        chunk_id = str(chunk.id)
        score = 0.85 - (i * 0.05)
        
        if chunk_id in combined:
            combined[chunk_id]["score"] += 0.1
            combined[chunk_id]["search_type"] = "hybrid"
            combined[chunk_id]["score"] = min(0.99, combined[chunk_id]["score"])
        else:
            combined[chunk_id] = {
                "chunk_id": chunk_id,
                "doc_id": str(chunk.document_id),
                "chunk_index": chunk.chunk_index,
                "content": chunk.content,
                "score": score,
                "search_type": "vector"
            }
            
    results_list = list(combined.values())
    results_list.sort(key=lambda x: x["score"], reverse=True)
    
    # Get top RRF candidates for re-ranking
    candidates = results_list[:pool_size]
    
    # Stage 2: Second-pass re-ranking
    ranked_results = await rerank_chunks(query, candidates, limit)
    return ranked_results


