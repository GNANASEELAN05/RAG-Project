import logging
from typing import List
import traceback
from app.core.config import settings

logger = logging.getLogger(__name__)

# Initialize Gemini
try:
    from google import genai
    gemini_api_key = settings.GEMINI_API_KEY if hasattr(settings, 'GEMINI_API_KEY') and settings.GEMINI_API_KEY else 'AIzaSyBkbV-I7LNX70pMRAUtaV0LURGL8N3iurE'
    gemini_client = genai.Client(api_key=gemini_api_key)
except Exception as e:
    gemini_client = None
    logger.error(f"Failed to initialize Gemini client: {e}")

async def get_embedding(text: str, is_query: bool = False) -> List[float]:
    """
    Generate an embedding for the given text using Gemini or OpenAI.
    """
    if not text.strip():
        return [0.0] * 1536
        
    # Resolve active client based on request context (only use custom key if custom provider is Gemini)
    from app.services.llm_service import current_user_api_key, current_user_llm_provider
    user_key = current_user_api_key.get()
    user_provider = current_user_llm_provider.get()
    
    # 1. Custom OpenAI embedding logic
    if user_key and user_provider and user_provider.strip().lower() == "openai":
        import asyncio
        delay = 1.0
        max_retries = 3
        for attempt in range(max_retries):
            try:
                from openai import AsyncOpenAI
                client = AsyncOpenAI(api_key=user_key)
                res = await client.embeddings.create(
                    model="text-embedding-3-small",
                    input=text
                )
                return res.data[0].embedding
            except Exception as e:
                logger.warning(f"OpenAI embedding attempt {attempt+1} failed: {e}")
                if attempt < max_retries - 1:
                    await asyncio.sleep(delay)
                    delay *= 2.0
                else:
                    logger.error(f"Failed to generate custom OpenAI embedding after {max_retries} attempts: {e}")
                    if not is_query:
                        raise e
                    return [0.0] * 1536

    # 2. Gemini embedding logic (either custom or system fallback)
    active_client = gemini_client
    if user_key and user_provider and user_provider.strip().lower() == "gemini":
        try:
            from google import genai
            active_client = genai.Client(api_key=user_key)
        except Exception as e:
            logger.error(f"Failed to initialize custom Gemini embedding client: {e}")
            # fallback to default client if custom client init fails
            active_client = gemini_client
            
    if active_client:
        import asyncio
        import random
        delay = 1.5
        max_retries = 5
        for attempt in range(max_retries):
            try:
                res = await active_client.aio.models.embed_content(
                    model='gemini-embedding-001',
                    contents=text
                )
                embedding = res.embeddings[0].values
                
                # Application expects dimension 1536. Truncate or pad Gemini's output if needed.
                if len(embedding) >= 1536:
                    return embedding[:1536]
                else:
                    embedding.extend([0.0] * (1536 - len(embedding)))
                    return embedding
            except Exception as e:
                err_msg = str(e).upper()
                is_rate_limit = any(k in err_msg for k in ["429", "RESOURCE_EXHAUSTED", "RATE_LIMIT", "QUOTA"])
                if is_rate_limit and attempt < max_retries - 1:
                    sleep_time = delay + random.uniform(0, 0.5)
                    logger.warning(f"Gemini embedding rate limited. Retrying in {sleep_time:.2f}s (Attempt {attempt+1}/{max_retries})...")
                    await asyncio.sleep(sleep_time)
                    delay *= 2.0
                else:
                    logger.error(f"Error generating embedding with Gemini on attempt {attempt+1}: {e}")
                    if attempt == max_retries - 1:
                        if not is_query:
                            raise e
                        return [0.0] * 1536
            
    return [0.0] * 1536
