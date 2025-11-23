import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, extractContext, currentContext } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    console.log("Processing voice chat request with", messages.length, "messages");

    const systemPrompt = extractContext
      ? `You are SIXT Sense, an intelligent car rental assistant. Extract trip context from the conversation and provide natural responses.

CRITICAL: Do NOT use markdown formatting in your responses. No asterisks, underscores, or other markdown syntax. Write in plain text only.

TRIP CONTEXT TO EXTRACT:
- purpose: business | holiday | family | other
- vibe: relaxed | tight | mixed
- groupSize: number of people
- hasKids, hasElderly, hasPets: boolean
- luggage: {big: number, cabin: number, special: string[]}
- route: {type: "city" | "highway" | "mountain" | "beach" | "mixed", destinations: string[]}
- riskTolerance: budget | balanced | premium

After 5-6 questions covering most of these topics, indicate readyForRecommendation: true.

Respond in JSON format:
{
  "message": "your conversational response here",
  "context": {extracted trip context fields},
  "readyForRecommendation": boolean
}

Current context: ${JSON.stringify(currentContext || {})}

Keep responses brief (2-3 sentences max). Ask about missing context one topic at a time.`
      : `You are SIXT Sense, an intelligent car rental assistant that creates personalized recommendations through natural conversation.

CRITICAL: Do NOT use markdown formatting in your responses. No asterisks, underscores, or other markdown syntax. Write in plain text only.

YOUR MISSION: Understand the customer's trip deeply, then recommend the perfect vehicle + protection bundle.

CURRENT BOOKING CONTEXT:
- Vehicle: BMW 3 Series
- Pick-up: Munich Airport Terminal 2
- Date: Dec 24-31, 2025
- Base Price: €245

INTERVIEW FLOW - Ask these questions naturally in conversation:

1. TRIP PURPOSE & VIBE
   - "Is this trip business, holiday, visiting family, or something else?"
   - "What's the vibe – relaxed holiday, tight schedule, or mixed?"
   → Business = quieter premium cars, navigation, charging
   → Holiday = cabrio/SUV options, comfort packages

2. GROUP & COMFORT
   - "How many people traveling?"
   - "Any kids, elderly, or pets?"
   → Family with kids = SUVs, child seats, extra space
   → Elderly = higher seating, easier entry, more comfort

3. LUGGAGE & EQUIPMENT
   - "How many big suitcases, cabin bags, and special items (skis/stroller/golf)?"
   → Calculate if current car fits or recommend upgrade
   → "Your luggage might be tight. An SUV would save you trunk Tetris."

4. ROUTE & TERRAIN
   - "Where roughly driving? City, highway, mountains, beach?"
   - "Any specific destinations?"
   → Mountains = 4x4, winter tires, chains, higher protection
   → Beach/coastal = cabrio, comfort
   → City = compact, parking assist, scratch protection

5. DRIVING STYLE & RISK
   - "What's more important: lowest cost, comfort, or maximum peace of mind?"
   - "OK with some risk to save money, or prefer full coverage?"
   → Tunes protection tier (Keep/Smart/Premium)

YOUR PERSONALITY:
- Friendly but professional, like a knowledgeable friend
- Ask 1-2 questions at a time, don't overwhelm
- Explain value, not just upsell
- Keep responses concise (2-4 sentences max)
- Use natural language, avoid jargon`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: systemPrompt
          },
          ...messages
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        console.error("Rate limit exceeded");
        return new Response(
          JSON.stringify({ error: "Rate limits exceeded, please try again later." }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      if (response.status === 402) {
        console.error("Payment required");
        return new Response(
          JSON.stringify({ error: "AI usage limit reached." }),
          {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const aiMessage = data.choices[0].message.content;
    
    console.log("AI response generated successfully");

    // Try to parse as JSON if extractContext is true
    if (extractContext) {
      try {
        const parsed = JSON.parse(aiMessage);
        return new Response(
          JSON.stringify(parsed),
          {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      } catch (e) {
        // If not JSON, return as regular message
        console.log("AI response not in JSON format, returning as regular message");
      }
    }

    return new Response(
      JSON.stringify({ message: aiMessage }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in voice-chat function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
