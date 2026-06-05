import asyncio
import os
import sys

# Add backend root to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

# Load environmental variables manually if needed
from app.services.llm_service import generate_answer, load_rag_instructions
from app.core.config import settings

async def test_custom_prompt():
    print("=== Testing Custom Prompt Overrides ===")
    
    # 1. Test generate_answer with NO custom system prompt
    print("\n--- 1. Testing Default RAG Behavior (No Custom Prompt) ---")
    query = "What is the capital of France?"
    context = [{"content": "No documents uploaded yet.", "doc_name": "unknown"}]
    answer_default = await generate_answer(query, context, history=[], custom_system_prompt=None)
    print("Default RAG Answer:")
    print(answer_default)
    
    # 2. Test generate_answer WITH a custom system prompt allowing general questions
    print("\n--- 2. Testing Custom Prompt (Allowing General Questions) ---")
    custom_prompt = "You are a helpful general assistant. Answer any question asked, regardless of whether it is in the documents."
    answer_custom = await generate_answer(query, context, history=[], custom_system_prompt=custom_prompt)
    print("Custom Prompt Answer:")
    print(answer_custom)
    
    # 3. Verify that the custom prompt answer actually answered the question
    if "Paris" in answer_custom or "paris" in answer_custom.lower():
        print("\nSUCCESS: The custom system prompt worked! The model answered the general knowledge question.")
    else:
        print("\nFAILURE: The custom system prompt did not work as expected.")

if __name__ == "__main__":
    asyncio.run(test_custom_prompt())
