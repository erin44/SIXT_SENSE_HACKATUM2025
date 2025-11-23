from fastapi import APIRouter, HTTPException
import logging

from ..schemas import VoiceChatRequest
from ..services.openai_service import get_chat_completion

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/chat")
async def voice_chat(request: VoiceChatRequest):
    """Voice agent conversation using OpenAI"""
    try:
        messages = request.messages
        extract_context = request.extractContext
        current_context = request.currentContext or {}
        
        logger.info(f"Processing voice chat with {len(messages)} messages")
        
        # System prompt
        if extract_context:
            system_prompt = f"""You are SIXT Sense, an intelligent car rental assistant. Extract trip context from the conversation and provide natural responses.

CRITICAL: Do NOT use markdown formatting in your responses. No asterisks, underscores, or other markdown syntax. Write in plain text only.

TRIP CONTEXT TO EXTRACT:
- purpose: business | holiday | family | other
- vibe: relaxed | tight | mixed
- groupSize: number of people
- hasKids, hasElderly, hasPets: boolean
- luggage: {{big: number, cabin: number, special: string[]}}
- route: {{type: "city" | "highway" | "mountain" | "beach" | "mixed", destinations: string[]}}
- riskTolerance: budget | balanced | premium

After 5-6 questions covering most of these topics, indicate readyForRecommendation: true.

Respond in JSON format:
{{
  "message": "your conversational response here",
  "context": {{extracted trip context fields}},
  "readyForRecommendation": boolean
}}

Current context: {current_context}

Keep responses brief (2-3 sentences max). Ask about missing context one topic at a time."""
        else:
            system_prompt = """You are SIXT Sense, an intelligent car rental assistant that creates personalized recommendations through natural conversation.

CRITICAL: Do NOT use markdown formatting in your responses. No asterisks, underscores, or other markdown syntax. Write in plain text only.

YOUR PERSONALITY:
- Friendly but professional, like a knowledgeable friend
- Ask 1-2 questions at a time, don't overwhelm
- Explain value, not just upsell
- Keep responses concise (2-4 sentences max)
- Use natural language, avoid jargon"""
        
        # Add system message
        full_messages = [{"role": "system", "content": system_prompt}] + messages
        
        # Get AI completion
        ai_response = await get_chat_completion(full_messages)
        
        # Try to parse as JSON if extractContext is true
        if extract_context:
            try:
                import json
                parsed = json.loads(ai_response)
                return parsed
            except:
                logger.warning("AI response not in JSON format, returning as regular message")
        
        return {"message": ai_response}
        
    except Exception as e:
        logger.error(f"Error in voice chat: {e}")
        raise HTTPException(status_code=500, detail=str(e))
