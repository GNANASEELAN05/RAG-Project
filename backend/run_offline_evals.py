import asyncio
import os
import sys
import json
from datetime import datetime

# Add backend root to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.db.session import AsyncSessionLocal
from app.models.document import Document
from app.services.chat_service import process_chat_query
from app.services.evaluation_service import evaluate_rag_response
from sqlalchemy import select

# Default test questions to evaluate RAG pipeline
DEFAULT_TEST_QUESTIONS = [
    "What is the main topic discussed in the uploaded files?",
    "List the key points or findings from the document.",
    "Can you provide a summary of the document contents?"
]

async def run_offline_benchmarks():
    print("==================================================")
    print("STARTING OFFLINE RAG PIPELINE BENCHMARKS")
    print("==================================================")
    
    # 1. Fetch completed documents to find an active project
    async with AsyncSessionLocal() as db:
        stmt = select(Document).where(Document.status == "completed").limit(10)
        res = await db.execute(stmt)
        docs = res.scalars().all()
        
    if not docs:
        print("No completed documents found in the database.")
        print("Please upload and process some documents in the web application first.")
        return
        
    # Group by project_id
    project_docs = {}
    for d in docs:
        project_docs.setdefault(d.project_id, []).append(str(d.id))
        
    project_id = list(project_docs.keys())[0]
    doc_ids = project_docs[project_id]
    
    print(f"Selected Project: '{project_id}'")
    print(f"Found {len(doc_ids)} completed documents for evaluation.")
    print("--------------------------------------------------\n")
    
    results = []
    total_f, total_r, total_p = 0.0, 0.0, 0.0
    
    for idx, query in enumerate(DEFAULT_TEST_QUESTIONS):
        print(f"[{idx+1}/{len(DEFAULT_TEST_QUESTIONS)}] Query: '{query}'")
        print("   Processing chat query through RAG pipeline...")
        
        try:
            async with AsyncSessionLocal() as session:
                # Process chat query (RAG pipeline)
                chat_res = await process_chat_query(
                    db=session,
                    vector_db=session,
                    document_ids=doc_ids,
                    query=query,
                    top_k=5,
                    project_id=project_id
                )
            
            answer = chat_res.get("answer", "")
            sources = chat_res.get("sources", [])
            
            # Format context chunks for evaluator
            context_chunks = [{"content": f"Source chunk from document index {s.get('chunk_index')}", "doc_name": s.get("doc_name")} for s in sources]
            
            print("   Evaluating response metrics (Gemini-as-a-judge)...")
            scores = await evaluate_rag_response(query, answer, context_chunks)
            
            if scores:
                f = scores.get("faithfulness", 0.0)
                r = scores.get("answer_relevance", 0.0)
                p = scores.get("retrieval_precision", 0.0)
                
                total_f += f
                total_r += r
                total_p += p
                
                print(f"   Scores -> Faithfulness: {f:.2f} | Relevance: {r:.2f} | Precision: {p:.2f}")
                results.append({
                    "query": query,
                    "answer": answer[:150] + "...",
                    "faithfulness": f,
                    "relevance": r,
                    "precision": p
                })
            else:
                print("   Failed to score this query.")
                
        except Exception as e:
            print(f"   Error running evaluation: {e}")
        print()
            
        # Print Summary Card
        num_evals = len(results)
        if num_evals > 0:
            avg_f = total_f / num_evals
            avg_r = total_r / num_evals
            avg_p = total_p / num_evals
            
            print("==================================================")
            print("OFFLINE BENCHMARK REPORT CARD SUMMARY")
            print("==================================================")
            print(f"Total Queries Evaluated:    {num_evals}")
            print(f"Average Faithfulness:       {avg_f:.2f} / 1.00  (Is answer grounded in docs?)")
            print(f"Average Answer Relevance:   {avg_r:.2f} / 1.00  (Is query answered completely?)")
            print(f"Average Retrieval Precision:{avg_p:.2f} / 1.00  (Are chunks relevant?)")
            print("--------------------------------------------------")
            
            overall_health = (avg_f + avg_r + avg_p) / 3.0
            print(f"Pipeline Health Score:      {overall_health * 100:.1f} %")
            print("==================================================")
        else:
            print("No successful evaluations were completed.")

if __name__ == "__main__":
    asyncio.run(run_offline_benchmarks())
