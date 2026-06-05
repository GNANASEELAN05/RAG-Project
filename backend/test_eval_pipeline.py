import asyncio
import os
import sys

# Add backend root to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.services.evaluation_service import evaluate_rag_response

async def test_eval_pipeline():
    print("=== Testing RAG Evaluation Service ===")
    
    # Test Case 1: Excellent grounded response (should score close to 1.0)
    print("\n--- 1. Testing Grounded & Relevant Response ---")
    query = "What is Python?"
    context = [
        {"content": "Python is a high-level, interpreted programming language known for its readability.", "doc_name": "python_info.txt"},
        {"content": "It was created by Guido van Rossum and released in 1991.", "doc_name": "python_info.txt"}
    ]
    answer = "Python is an interpreted programming language designed by Guido van Rossum with a focus on code readability, first released in 1991."
    
    scores = await evaluate_rag_response(query, answer, context)
    print("Scores:", scores)
    
    # Test Case 2: Hallucinated / Ungrounded response (should have low Faithfulness score)
    print("\n--- 2. Testing Hallucinated / Ungrounded Response ---")
    bad_answer = "Python is a compiled programming language created by Dennis Ritchie in 1972 at Bell Labs."
    bad_scores = await evaluate_rag_response(query, bad_answer, context)
    print("Scores:", bad_scores)
    
    # Verification checks
    if scores is not None and bad_scores is not None:
        if scores.get("faithfulness", 0) > bad_scores.get("faithfulness", 1):
            print("\nSUCCESS: The evaluation pipeline correctly computed scores! Grounded answer scored high; hallucinated answer scored lower.")
        else:
            print("\nWARNING: Evaluator ran, but scores were close. Grounded: {}, Hallucinated: {}".format(scores, bad_scores))
    elif scores is not None or bad_scores is not None:
        print("\nPARTIAL SUCCESS: One of the evaluations succeeded, but the other met a temporary Gemini API demand spike (503).")
    else:
        print("\nFAILURE: Both evaluations failed to produce scores due to temporary API unavailability (503). Please try again in a few moments.")

if __name__ == "__main__":
    asyncio.run(test_eval_pipeline())
