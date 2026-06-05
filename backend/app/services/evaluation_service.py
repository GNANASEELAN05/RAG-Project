import logging
import json
import asyncio
from typing import List, Dict, Any, Optional
from app.services.llm_service import generate_gemini_response
from app.db.session import AsyncSessionLocal
from app.models.evaluation import RAGEvaluation

logger = logging.getLogger(__name__)

async def evaluate_rag_response(query: str, answer: str, context_chunks: List[Dict[str, Any]]) -> Optional[Dict[str, float]]:
    """
    Evaluate a RAG response using Gemini as an LLM judge.
    Calculates:
      - Faithfulness: Is the answer grounded in the context chunks?
      - Answer Relevance: Does the answer directly address the user query?
      - Retrieval Precision: Are the retrieved chunks relevant to the user query?
    
    Returns a dict containing:
      {
         "faithfulness": float (0.0 to 1.0),
         "answer_relevance": float (0.0 to 1.0),
         "retrieval_precision": float (0.0 to 1.0)
      }
    """
    from app.services.llm_service import should_bypass_optional_llm
    if should_bypass_optional_llm():
        logger.warning("Bypassing background pipeline evaluation due to recent rate limits.")
        return None

    context_text = "\n".join(f"[Chunk {idx+1}]: {chunk.get('content', '')}" for idx, chunk in enumerate(context_chunks))
    
    system_instruction = (
        "You are an expert RAG pipeline evaluator acting as a quality assurance judge.\n"
        "Your task is to grade a RAG pipeline's response based on the original user query and the retrieved context chunks.\n\n"
        "Evaluate the following three metrics on a scale of 0.0 to 1.0:\n"
        "1. 'faithfulness': Measure if the generated answer is fully grounded in and supported by the context chunks.\n"
        "   - Score 1.0 if every single claim/fact in the answer is directly supported by the context.\n"
        "   - Score 0.0 if the answer contains completely fabricated claims not supported at all by the context.\n"
        "   - Score between 0.0 and 1.0 if some claims are supported but others are based on external knowledge or extrapolation.\n"
        "2. 'answer_relevance': Measure if the generated answer directly, clearly, and completely answers the user's query.\n"
        "   - Score 1.0 if the answer is highly relevant, specific, and fully answers the question.\n"
        "   - Score 0.0 if the answer is completely off-topic or fails to address the question.\n"
        "   - Score between 0.0 and 1.0 if it partially answers the query but misses key parts.\n"
        "3. 'retrieval_precision': Measure the relevance of the retrieved context chunks to the user's query.\n"
        "   - Score 1.0 if all context chunks contain relevant information that helps answer the query.\n"
        "   - Score 0.0 if none of the context chunks contain any relevant information.\n"
        "   - Score between 0.0 and 1.0 based on the proportion of chunks that are relevant (e.g. 2 out of 4 relevant chunks = 0.5).\n\n"
        "Format the output strictly as a raw JSON object containing:\n"
        "{\n"
        "  \"faithfulness\": 0.95,\n"
        "  \"faithfulness_reason\": \"...\",\n"
        "  \"answer_relevance\": 0.90,\n"
        "  \"answer_relevance_reason\": \"...\",\n"
        "  \"retrieval_precision\": 0.75,\n"
        "  \"retrieval_precision_reason\": \"...\"\n"
        "}\n"
        "Do not output markdown code blocks or surrounding text. Output only raw valid JSON."
    )
    
    user_prompt = (
        f"USER QUERY: {query}\n\n"
        f"CONTEXT CHUNKS:\n{context_text if context_text else 'No context chunks retrieved.'}\n\n"
        f"GENERATED ANSWER:\n{answer}\n\n"
        f"Generate the evaluation JSON:"
    )
    
    try:
        res = await generate_gemini_response(user_prompt, system_instruction, temperature=0.0)
        
        # Check for error messages first
        error_messages = [
            "Sorry, I encountered an error while communicating with the AI service.",
            "Gemini client is not configured properly."
        ]
        if any(err in res for err in error_messages):
            logger.warning("RAG evaluation failed due to Gemini error.")
            return None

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
        
        # Ensure values are within range 0.0 to 1.0
        return {
            "faithfulness": max(0.0, min(1.0, float(scores.get("faithfulness", 0.5)))),
            "answer_relevance": max(0.0, min(1.0, float(scores.get("answer_relevance", 0.5)))),
            "retrieval_precision": max(0.0, min(1.0, float(scores.get("retrieval_precision", 0.5))))
        }
    except Exception as e:
        logger.error(f"Failed to evaluate RAG response using Gemini: {e}. Raw response: {res}")
        return None

async def evaluate_and_log_chat(query: str, answer: str, context_chunks: List[Dict[str, Any]], project_id: str):
    """
    Run evaluation and save the metrics log in the database.
    This runs asynchronously in the background.
    """
    # Wait 100ms to allow parent request to fully commit/finish
    await asyncio.sleep(0.1)
    
    try:
        scores = await evaluate_rag_response(query, answer, context_chunks)
        if not scores:
            logger.warning("No scores generated, skipping evaluation log.")
            return
            
        async with AsyncSessionLocal() as db:
            eval_record = RAGEvaluation(
                project_id=project_id,
                query=query,
                answer=answer,
                faithfulness=scores["faithfulness"],
                answer_relevance=scores["answer_relevance"],
                retrieval_precision=scores["retrieval_precision"]
            )
            db.add(eval_record)
            await db.commit()
            logger.info(f"Successfully saved pipeline evaluation for query: '{query[:30]}...' -> F: {scores['faithfulness']}, R: {scores['answer_relevance']}, P: {scores['retrieval_precision']}")
    except Exception as e:
        logger.error(f"Error during evaluate_and_log_chat: {str(e)}", exc_info=True)
