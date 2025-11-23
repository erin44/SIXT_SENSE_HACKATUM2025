from openai import AsyncOpenAI
from ..config import settings
from typing import List, Dict, Any
import logging

logger = logging.getLogger(__name__)

client = AsyncOpenAI(api_key=settings.openai_api_key)


async def get_chat_completion(
    messages: List[Dict[str, str]],
    model: str = "gpt-4o-mini",
    temperature: float = 0.7
) -> str:
    """Get a chat completion from OpenAI"""
    try:
        response = await client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=temperature
        )
        return response.choices[0].message.content
    except Exception as e:
        logger.error(f"OpenAI API error: {e}")
        raise


async def get_recommendations_completion(
    system_prompt: str,
    user_message: str,
    model: str = "gpt-4o-mini"
) -> str:
    """Get AI recommendations for booking"""
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_message}
    ]
    return await get_chat_completion(messages, model=model, temperature=0.7)
