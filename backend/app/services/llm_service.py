import logging
import time
import contextvars
from typing import List, Dict, Any, Optional
from app.core.config import settings

logger = logging.getLogger(__name__)

# Declare request-scoped context variables for custom API keys
current_user_api_key: contextvars.ContextVar[Optional[str]] = contextvars.ContextVar("current_user_api_key", default=None)
current_user_llm_provider: contextvars.ContextVar[Optional[str]] = contextvars.ContextVar("current_user_llm_provider", default=None)
current_user_llm_model: contextvars.ContextVar[Optional[str]] = contextvars.ContextVar("current_user_llm_model", default=None)

# Initialize Gemini
try:
    from google import genai
    from google.genai import types
    gemini_api_key = settings.GEMINI_API_KEY if hasattr(settings, 'GEMINI_API_KEY') and settings.GEMINI_API_KEY else 'AIzaSyBkbV-I7LNX70pMRAUtaV0LURGL8N3iurE'
    gemini_client = genai.Client(api_key=gemini_api_key)
except Exception as e:
    gemini_client = None
    logger.error(f"Failed to initialize Gemini client: {e}")

# Rate limit / Quota tracking state
_last_rate_limit_time = 0.0
RATE_LIMIT_COOLDOWN = 60.0 # Bypasses optional steps for 60 seconds if rate limited

def register_rate_limit_hit():
    global _last_rate_limit_time
    _last_rate_limit_time = time.time()
    logger.warning("Rate limit / Quota exceeded detected! Activating 60-second optional LLM bypass.")

def should_bypass_optional_llm() -> bool:
    if not gemini_client:
        return True
    # Bypass optional steps if using default key (no custom API key) to preserve quota
    if not current_user_api_key.get():
        return True
    global _last_rate_limit_time
    elapsed = time.time() - _last_rate_limit_time
    return elapsed < RATE_LIMIT_COOLDOWN

def load_rag_instructions() -> str:
    """
    Load prompt guidelines dynamically from the decoupled JSON file.
    """
    import json
    import os
    
    # Path to the prompts file
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    prompts_path = os.path.join(base_dir, "prompts", "rag_prompts.json")
    
    try:
        with open(prompts_path, "r", encoding="utf-8") as f:
            data = json.load(f)
            
        header = data.get("system_instruction_header", "You are an enterprise AI assistant with RAG capabilities.")
        
        factuality_block = "FACTUALITY RULES:\n" + "\n".join(f"- {rule}" for rule in data.get("factuality_rules", []))
        citation_block = "CITATION RULES:\n" + "\n".join(f"- {rule}" for rule in data.get("citation_rules", []))
        tone_block = "TONE & STYLE RULES:\n" + "\n".join(f"- {rule}" for rule in data.get("tone_rules", []))
        formatting_block = "FORMATTING RULES:\n" + "\n".join(f"{idx+1}{rule}" for idx, rule in enumerate(data.get("formatting_rules", [])))
        
        return f"{header}\n\n{factuality_block}\n\n{citation_block}\n\n{tone_block}\n\n{formatting_block}\n"
    except Exception as e:
        logger.error(f"Failed to load prompts from RAG prompt file: {e}. Falling back to default.")
        return (
            "You are an enterprise AI assistant with RAG capabilities.\n"
            "You MUST answer using the provided document context. Do not use external general knowledge.\n"
            "FORMATTING RULES:\n"
            "1. Start the response with the title in bold, exactly like this: **Title: [The topic being discussed]**\n"
            "2. Next, provide a short description or definition in a paragraph.\n"
            "3. List all important points one by one vertically.\n"
            "4. EVERY single bullet point or sub-point MUST start on a NEW LINE. NEVER put multiple bullet points on the same line.\n"
            "5. You MUST use a big dot (●) for all bullet points.\n"
            "6. Insert a blank empty line (double line break) between each bullet point.\n"
            "7. The title or main keyword of each important point MUST be in **bold** and followed by a colon (:).\n"
        )

async def generate_llm_response(user_prompt: str, system_instruction: str, temperature: float = 0.7) -> str:
    from google import genai
    from google.genai import types
    
    user_key = current_user_api_key.get()
    user_provider = current_user_llm_provider.get()
    user_model = current_user_llm_model.get()
    
    if user_key and user_provider:
        provider_clean = user_provider.strip().lower()
        if provider_clean == "openai":
            try:
                from openai import AsyncOpenAI
                client = AsyncOpenAI(api_key=user_key)
                model_name = user_model or "gpt-4o-mini"
                
                messages = []
                if system_instruction:
                    messages.append({"role": "system", "content": system_instruction})
                messages.append({"role": "user", "content": user_prompt})
                
                response = await client.chat.completions.create(
                    model=model_name,
                    messages=messages,
                    temperature=temperature
                )
                return response.choices[0].message.content or ""
            except Exception as e:
                logger.error(f"Custom OpenAI generation failed: {e}")
                return "Sorry, I encountered an error while communicating with the custom OpenAI service. Please check your API key."
                
        elif provider_clean == "gemini":
            try:
                client = genai.Client(api_key=user_key)
                model_name = user_model or getattr(settings, "LLM_MODEL", "gemini-2.5-flash")
                response = await client.aio.models.generate_content(
                    model=model_name,
                    contents=user_prompt,
                    config=types.GenerateContentConfig(
                        temperature=temperature,
                        system_instruction=system_instruction
                    )
                )
                return response.text or ""
            except Exception as e:
                logger.error(f"Custom Gemini generation failed: {e}")
                return "Sorry, I encountered an error while communicating with the custom Gemini service. Please check your API key."
                
        elif provider_clean == "deepseek":
            try:
                from openai import AsyncOpenAI
                client = AsyncOpenAI(api_key=user_key, base_url="https://api.deepseek.com")
                model_name = user_model or "deepseek-chat"
                
                messages = []
                if system_instruction:
                    messages.append({"role": "system", "content": system_instruction})
                messages.append({"role": "user", "content": user_prompt})
                
                response = await client.chat.completions.create(
                    model=model_name,
                    messages=messages,
                    temperature=temperature
                )
                return response.choices[0].message.content or ""
            except Exception as e:
                logger.error(f"Custom DeepSeek generation failed: {e}")
                return "Sorry, I encountered an error while communicating with the custom DeepSeek service. Please check your API key."

        elif provider_clean == "openrouter":
            try:
                from openai import AsyncOpenAI
                client = AsyncOpenAI(
                    api_key=user_key,
                    base_url="https://openrouter.ai/api/v1",
                    default_headers={
                        "HTTP-Referer": "http://localhost:3000",
                        "X-Title": "RAG Project",
                    }
                )
                model_name = user_model or "meta-llama/llama-3.1-8b-instruct"
                
                messages = []
                if system_instruction:
                    messages.append({"role": "system", "content": system_instruction})
                messages.append({"role": "user", "content": user_prompt})
                
                response = await client.chat.completions.create(
                    model=model_name,
                    messages=messages,
                    temperature=temperature
                )
                return response.choices[0].message.content or ""
            except Exception as e:
                logger.error(f"Custom OpenRouter generation failed: {e}")
                return "Sorry, I encountered an error while communicating with the custom OpenRouter service. Please check your API key."
                
        else:
            try:
                from openai import AsyncOpenAI
                client = AsyncOpenAI(api_key=user_key)
                model_name = user_model or "gpt-4o-mini"
                
                messages = []
                if system_instruction:
                    messages.append({"role": "system", "content": system_instruction})
                messages.append({"role": "user", "content": user_prompt})
                
                response = await client.chat.completions.create(
                    model=model_name,
                    messages=messages,
                    temperature=temperature
                )
                return response.choices[0].message.content or ""
            except Exception as e:
                logger.error(f"Custom compatibility provider generation failed: {e}")
                return f"Sorry, I encountered an error communicating with your custom AI provider ({user_provider})."

    # Fallback to default Gemini client
    if not gemini_client:
        return "Gemini client is not configured properly."
    try:
        model_name = getattr(settings, "LLM_MODEL", "gemini-2.5-flash")
        response = await gemini_client.aio.models.generate_content(
            model=model_name,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                temperature=temperature,
                system_instruction=system_instruction
            )
        )
        return response.text or ""
    except Exception as e:
        logger.error(f"Gemini generation failed: {e}")
        err_msg = str(e).upper()
        if any(keyword in err_msg for keyword in ["429", "RESOURCE_EXHAUSTED", "503", "UNAVAILABLE", "QUOTA"]):
            register_rate_limit_hit()
        return "Sorry, I encountered an error while communicating with the AI service. Please try again later."

async def generate_gemini_response(user_prompt: str, system_instruction: str, temperature: float = 0.7) -> str:
    return await generate_llm_response(user_prompt, system_instruction, temperature)

async def generate_answer(question: str, context_chunks: List[Dict[str, Any]], history: List[Dict[str, str]] = None, temperature: float = 0.7, custom_system_prompt: str = None) -> str:
    """
    Generate an answer using Gemini based on the provided context chunks and history.
    """
    # Build the context string
    context_text = ""
    for i, chunk in enumerate(context_chunks):
        context_text += f"[Chunk {i+1}]\n{chunk['content']}\n\n"

    base_instruction = load_rag_instructions()

    if custom_system_prompt and custom_system_prompt.strip():
        system_instruction = custom_system_prompt.strip()
    else:
        system_instruction = base_instruction

    history_text = ""
    if history:
        for msg in history[-5:]:  # Include last 5 messages for context
            role = msg.get("role", "user")
            content = msg.get("content", "")
            history_text += f"{role.capitalize()}: {content}\n"

    user_prompt = (
        f"HISTORY:\n{history_text}\n\n"
        f"CONTEXT:\n{context_text}\n"
        f"QUESTION:\n{question}\n"
    )

    return await generate_gemini_response(user_prompt, system_instruction, temperature=temperature)

async def generate_standalone_query(query: str, history: List[Dict[str, str]] = None) -> str:
    """
    Rewrite a conversational query into standalone keywords using conversation history.
    """
    if should_bypass_optional_llm():
        logger.info("Bypassing query rewrite due to recent rate limits.")
        return query

    system_instruction = (
        "You are a search query optimizer for a RAG system.\n"
        "Your task is to take the user's latest query, along with the conversation history, "
        "and rewrite the query into a concise standalone phrase or set of keywords that captures the core entity and intent.\n"
        "Remove conversational filler like 'what is', 'explain', 'can you tell me about', etc.\n"
        "If the user is asking a follow-up (e.g., 'what are its properties?'), resolve the pronouns using the history.\n"
        "Output ONLY the optimized keywords, nothing else. Do not use quotes or punctuation at the end."
    )
    
    history_text = ""
    if history:
        for msg in history[-5:]:  # Include last 5 messages for context
            role = msg.get("role", "user")
            content = msg.get("content", "")
            history_text += f"{role.capitalize()}: {content}\n"
            
    user_prompt = (
        f"HISTORY:\n{history_text}\n\n"
        f"LATEST QUERY: {query}\n\n"
        "Optimized standalone keywords:"
    )

    res = await generate_gemini_response(user_prompt, system_instruction)

    # Check if the LLM returned an error message
    error_messages = [
        "Sorry, I encountered an error while communicating with the AI service.",
        "Gemini client is not configured properly."
    ]
    if any(err in res for err in error_messages):
        return query

    # Clean up any potential markdown or quotes
    res = res.strip().strip('"').strip("'").replace("**", "")
    return res if res else query


async def analyze_sentiment(query: str) -> str:
    """
    Analyze the sentiment of a query using Gemini.
    Returns: POSITIVE, NEUTRAL, or NEGATIVE.
    """
    if should_bypass_optional_llm():
        return "NEUTRAL"

    system_instruction = (
        "You are an AI assistant designed to classify the sentiment of a user's question.\n"
        "Respond with exactly one word from this list: [POSITIVE, NEUTRAL, NEGATIVE].\n"
        "Do not include explanation or other words. Be strict."
    )
    
    res = await generate_gemini_response(f"Query: {query}", system_instruction)
    res_clean = res.strip().upper()
    if "POSITIVE" in res_clean:
        return "POSITIVE"
    elif "NEGATIVE" in res_clean:
        return "NEGATIVE"
    return "NEUTRAL"


async def detect_faqs(queries: List[str]) -> List[Dict[str, Any]]:
    """
    Group/cluster similar user queries into FAQ groupings dynamically using Gemini.
    """
    if not queries:
        return []
        
    # Check if we should bypass this optional LLM call (e.g. using default key)
    if should_bypass_optional_llm():
        query_counts = {}
        for q in queries:
            q_clean = q.strip()
            if q_clean:
                query_counts[q_clean] = query_counts.get(q_clean, 0) + 1
        fallback = []
        for q, count in sorted(query_counts.items(), key=lambda x: x[1], reverse=True):
            fallback.append({
                "question": q,
                "count": count,
                "variations": [q]
            })
        return fallback[:10]
        
    import json
    # Count exact frequency first to send a condensed list to LLM
    query_counts = {}
    for q in queries:
        q_clean = q.strip()
        if q_clean:
            query_counts[q_clean] = query_counts.get(q_clean, 0) + 1
            
    # Send unique queries with their exact count
    queries_input = [{"query": q, "count": count} for q, count in query_counts.items()]
    
    system_instruction = (
        "You are an analytics AI assistant. Your task is to group similar user queries into FAQ groups.\n"
        "Queries in the same group represent the same underlying intent/question, even if phrased differently.\n"
        "For each group, provide:\n"
        "1. 'question': The standardized representative question for this group (e.g. 'What is the return policy?').\n"
        "2. 'count': The total count of all queries in this group (sum of counts of matching variations).\n"
        "3. 'variations': A list of unique variations found in the input queries that fall under this group.\n"
        "Format the output strictly as a raw JSON list of objects, like:\n"
        "[{\"question\": \"...\", \"count\": 12, \"variations\": [\"...\", \"...\"]}]\n"
        "Do not output markdown code blocks. Output only raw valid JSON."
    )
    
    try:
        user_prompt = f"Group these queries:\n{json.dumps(queries_input)}"
        res = await generate_gemini_response(user_prompt, system_instruction)
        
        # Check if the LLM returned an error message
        error_messages = [
            "Sorry, I encountered an error while communicating with the AI service.",
            "Gemini client is not configured properly."
        ]
        if any(err in res for err in error_messages):
            raise ValueError(f"LLM returned error response: {res}")
            
        # Clean markdown formatting if any
        clean_res = res.strip()
        if clean_res.startswith("```json"):
            clean_res = clean_res[7:]
        if clean_res.startswith("```"):
            clean_res = clean_res[3:]
        if clean_res.endswith("```"):
            clean_res = clean_res[:-3]
        clean_res = clean_res.strip()
        
        faqs = json.loads(clean_res)
        faqs.sort(key=lambda x: x.get("count", 0), reverse=True)
        return faqs
    except Exception as e:
        logger.error(f"Failed to cluster FAQs using Gemini: {e}. Raw response: {res}")
        # Fallback exact grouping
        fallback = []
        for q, count in sorted(query_counts.items(), key=lambda x: x[1], reverse=True):
            fallback.append({
                "question": q,
                "count": count,
                "variations": [q]
            })
        return fallback[:10]


async def classify_intent(query: str, history: List[Dict[str, str]] = None) -> str:
    """
    Classify user query intent into CHIT_CHAT, RAG_QUERY, or GENERAL_KNOWLEDGE.
    """
    if should_bypass_optional_llm():
        logger.info("Bypassing intent classification due to recent rate limits. Defaulting to RAG_QUERY.")
        return "RAG_QUERY"

    system_instruction = (
        "You are an intent classifier for a search assistant.\n"
        "Classify the user's latest query into exactly one of these categories:\n"
        "- CHIT_CHAT: Greetings, politeness, jokes, expressions of thanks, or basic conversational ice-breakers "
        "(e.g. 'hello', 'how are you', 'tell me a joke', 'thank you', 'who are you').\n"
        "- GENERAL_KNOWLEDGE: General factual, programming, math, or history queries that are clearly not related "
        "to specific documents, private database schemas, or portfolio details (e.g. 'what is gravity', "
        "'write a python function to reverse a string', 'who is Obama', 'what is python language').\n"
        "- RAG_QUERY: Queries asking for specific information, details, comparisons, database queries, or documents "
        "(e.g. 'what projects did dheena build', 'find my invoices', 'what are the company guidelines', 'what is in this document').\n"
        "If the query could be answered by private documents, user portfolios, projects, or uploaded files, "
        "you MUST classify it as RAG_QUERY. Only classify as GENERAL_KNOWLEDGE if it is clearly an external generic topic.\n"
        "Respond with EXACTLY the category name, nothing else."
    )
    
    history_text = ""
    if history:
        for msg in history[-3:]:
            history_text += f"{msg.get('role', 'user')}: {msg.get('content', '')}\n"
            
    prompt = f"History:\n{history_text}\nQuery: {query}\nCategory:"
    res = await generate_gemini_response(prompt, system_instruction)
    res_clean = res.strip().upper()
    
    if "CHIT_CHAT" in res_clean:
        return "CHIT_CHAT"
    elif "GENERAL_KNOWLEDGE" in res_clean:
        return "GENERAL_KNOWLEDGE"
    return "RAG_QUERY"


async def generate_hyde_document(query: str) -> str:
    """
    Generate a hypothetical document (HyDE) answering the user's query.
    """
    if should_bypass_optional_llm():
        return ""

    system_instruction = (
        "You are a helpful AI assistant generating hypothetical document snippets for search retrieval.\n"
        "Given a query, write a single paragraph that represents a typical, well-written passage "
        "answering this query. Do not use phrases like 'based on the documents' or 'I think'. "
        "Write it as a direct factual statement, even if you are unsure of the details."
    )
    res = await generate_gemini_response(f"Query: {query}\nHypothetical Answer Snippet:", system_instruction)
    
    # Check for Gemini error responses
    error_messages = [
        "Sorry, I encountered an error while communicating with the AI service.",
        "Gemini client is not configured properly."
    ]
    if any(err in res for err in error_messages):
        return ""
    return res


async def generate_multi_queries(query: str, count: int = 3) -> List[str]:
    """
    Generate multiple variations of a search query to capture different search angles.
    """
    if should_bypass_optional_llm():
        return [query]

    system_instruction = (
        "You are a query expansion assistant.\n"
        "Generate 3 different search query variations/phrasings of the user's query to capture different semantic angles. "
        "Ensure the queries are distinct but target the same core question.\n"
        "Output each variation on a new line. Do not include numbering, bullets, or intro/outro text."
    )
    res = await generate_gemini_response(f"Original Query: {query}", system_instruction)
    
    # Check for Gemini error responses
    error_messages = [
        "Sorry, I encountered an error while communicating with the AI service.",
        "Gemini client is not configured properly."
    ]
    if any(err in res for err in error_messages):
        return [query]
        
    queries = [line.strip().strip('"').strip("'").replace("**", "") for line in res.split("\n") if line.strip()]
    if not queries:
        return [query]
    return queries[:count]


async def generate_chit_chat_response(query: str, history: List[Dict[str, str]] = None) -> str:
    """
    Generate a friendly, helpful conversational response to chit-chat.
    """
    system_instruction = (
        "You are a friendly, professional enterprise AI assistant with RAG capabilities.\n"
        "The user is engaging in chit-chat (greeting, thanking, expressing emotion, etc.).\n"
        "Provide a warm, concise, and helpful response. Invite them to ask questions about their documents or projects."
    )
    
    history_text = ""
    if history:
        for msg in history[-3:]:
            history_text += f"{msg.get('role', 'user')}: {msg.get('content', '')}\n"
            
    prompt = f"History:\n{history_text}\nUser: {query}\nResponse:"
    return await generate_gemini_response(prompt, system_instruction)


async def grade_retrieved_documents(query: str, chunks: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Evaluate if retrieved chunks are relevant to the user query.
    Returns a list of chunks classified as relevant.
    """
    if not chunks:
        return []
    if should_bypass_optional_llm():
        logger.info("Bypassing retrieval grading due to recent rate limits. Defaulting to all retrieved chunks.")
        return chunks
        
    from app.services.llm_service import generate_gemini_response
    import json
    
    # Ask LLM to grade each chunk
    chunks_input = [{"index": idx, "content": c["content"][:300]} for idx, c in enumerate(chunks)]
    
    system_instruction = (
        "You are a retrieval evaluator grading document relevance to a query.\n"
        "For each chunk, determine if it contains information relevant to answering the query.\n"
        "Grade relevance as 'YES' or 'NO'.\n"
        "Format the output strictly as a raw JSON list of objects, like:\n"
        "[{\"index\": 0, \"relevant\": \"YES\"}, {\"index\": 1, \"relevant\": \"NO\"}]\n"
        "Do not output markdown code blocks. Output only raw valid JSON."
    )
    
    user_prompt = f"Query: {query}\nChunks:\n{json.dumps(chunks_input)}"
    
    try:
        res = await generate_gemini_response(user_prompt, system_instruction)
        
        # Check for error messages first
        error_messages = [
            "Sorry, I encountered an error while communicating with the AI service.",
            "Gemini client is not configured properly."
        ]
        if any(err in res for err in error_messages):
            logger.warning("Retrieval grading failed due to Gemini error. Defaulting to returning all chunks.")
            return chunks

        # Clean markdown formatting if any
        clean_res = res.strip()
        if clean_res.startswith("```json"):
            clean_res = clean_res[7:]
        if clean_res.startswith("```"):
            clean_res = clean_res[3:]
        if clean_res.endswith("```"):
            clean_res = clean_res[:-3]
        clean_res = clean_res.strip()
        
        grades = json.loads(clean_res)
        relevant_indices = {item["index"] for item in grades if item.get("relevant") == "YES"}
        
        relevant_chunks = [chunks[idx] for idx in relevant_indices if idx < len(chunks)]
        return relevant_chunks
    except Exception as e:
        logger.error(f"Retrieve grading failed: {e}. Defaulting to returning all chunks.")
        return chunks


async def grade_answer_faithfulness(query: str, context_chunks: List[Dict[str, Any]], answer: str) -> bool:
    """
    Check if the generated answer is grounded in (faithful to) the retrieved context chunks.
    Returns True if faithful (no hallucination), False otherwise.
    """
    if not context_chunks:
        # If there's no context, it's either chit-chat or general knowledge, which is faithful by default.
        return True

    # Check if the answer itself is an error message
    error_messages = [
        "Sorry, I encountered an error while communicating with the AI service.",
        "Gemini client is not configured properly."
    ]
    if any(err in answer for err in error_messages):
        return True

    if should_bypass_optional_llm():
        logger.info("Bypassing faithfulness grading due to recent rate limits. Defaulting to True.")
        return True
        
    from app.services.llm_service import generate_gemini_response
    import json
    
    context_text = "\n".join(f"[Chunk {idx}]: {c['content']}" for idx, c in enumerate(context_chunks))
    
    system_instruction = (
        "You are a quality assurance evaluator grading AI answers for hallucinations.\n"
        "Determine if the generated answer is fully grounded in and supported by the retrieved context chunks.\n"
        "Do not allow any facts or claims not present in the context.\n"
        "Respond with exactly 'YES' if the answer is fully faithful and has no hallucinations, "
        "or 'NO' if the answer contains unsupported facts or claims.\n"
        "Respond with exactly one word: 'YES' or 'NO', nothing else."
    )
    
    user_prompt = f"CONTEXT:\n{context_text}\n\nGENERATED ANSWER:\n{answer}\n\nIs the answer faithful to the context?"
    
    try:
        res = await generate_gemini_response(user_prompt, system_instruction)
        # Check if the evaluation response itself is an error message
        if any(err in res for err in error_messages):
            logger.warning("Faithfulness grading failed due to Gemini error. Defaulting to True to avoid retry loops.")
            return True
            
        res_clean = res.strip().upper()
        return "YES" in res_clean
    except Exception as e:
        logger.error(f"Hallucination grading failed: {e}. Defaulting to True.")
        return True




