import asyncio
import os
import sys
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)

# Add backend root to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.db.session import AsyncSessionLocal
from app.services.chat_service import process_chat_query

async def test_chat_custom_prompt():
    print("=== Testing Chat Service Custom Prompt Integration ===")
    
    # Create DB and Vector DB sessions (using same SessionLocal as they use the same Postgres instance in this setup)
    async with AsyncSessionLocal() as db:
        # 1. Test standard greeting (CHIT_CHAT intent)
        print("\n--- 1. Testing Greeting (CHIT_CHAT) ---")
        res = await process_chat_query(
            db=db,
            vector_db=db,
            document_ids=[],
            query="Hello there!",
            system_prompt="Always answer in Spanish."
        )
        print("Response:", res)
        
        # 2. Test general knowledge query (GENERAL_KNOWLEDGE intent)
        print("\n--- 2. Testing General Knowledge (GENERAL_KNOWLEDGE) ---")
        res = await process_chat_query(
            db=db,
            vector_db=db,
            document_ids=[],
            query="Tell me about Python language.",
            system_prompt="Always start your response with 'Custom Prompt Active: '"
        )
        print("Response Answer:", res.get("answer"))
        
        # 3. Test RAG query with custom system prompt allowing general questions (RAG_QUERY intent)
        print("\n--- 3. Testing RAG Query with Custom Prompt ---")
        res = await process_chat_query(
            db=db,
            vector_db=db,
            document_ids=[],
            query="What is the capital of Japan?",
            system_prompt="You are a helpful assistant. You can answer general questions as well as document questions. Do not restrict yourself to documents."
        )
        print("Response Answer:", res.get("answer"))

if __name__ == "__main__":
    asyncio.run(test_chat_custom_prompt())
