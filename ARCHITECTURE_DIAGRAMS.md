# SIXT Sense - Architecture Diagrams for Presentation

This document contains mermaid diagrams for the Google Slides presentation.

---

## DIAGRAM 1: Voice Agent Tools Flow

**Purpose**: Shows how voice agent uses tools to complete bookings

```mermaid
graph TB
    A[🎤 Voice Input] --> B[ElevenLabs Agent]

    B --> C[Server Tools]
    B --> D[Client Tools]

    C --> E[Booking Data]
    C --> F[Vehicle Options]
    C --> G[AI Recommendations]
    C --> H[Weather & POIs]
    C --> I[Add to Cart]

    D --> J[Navigate to UI]
    D --> K[Complete Booking]

    E --> B
    F --> B
    G --> B
    H --> B
    I --> B
    J --> B
    K --> B

    B --> L[🔊 Voice Response]

    style B fill:#2196F3,color:#fff
    style C fill:#4CAF50,color:#000
    style D fill:#9C27B0,color:#fff
    style G fill:#FF9800,color:#000
```

---

## DIAGRAM 2: App Architecture (Simple)

**Purpose**: Shows the full PWA architecture with both manual and voice modes

```mermaid
graph LR
    A[🖥️ Frontend PWA] --> B[Voice Mode]
    A --> C[Manual Mode]

    B --> D[ElevenLabs Agent]
    C --> E[UI Selection]

    D --> F[Backend API]
    E --> F

    F --> G[OpenAI]
    F --> H[SIXT API]

    G --> I[Recommendations]
    I --> F

    style A fill:#4CAF50,color:#000
    style D fill:#2196F3,color:#fff
    style G fill:#FF9800,color:#000
    style H fill:#E91E63,color:#fff
    style I fill:#9C27B0,color:#fff
```

---

## Slide 5 - Tech Snapshot Content

### Frontend Column:
- ✅ Voice Agent UI (wake-word button + waveform animation)
- ✅ Manual mode + voice mode fully unified in same PWA
- ✅ Real-time speech-to-text → natural language trip understanding
- React 18 + TypeScript + Vite PWA
- ElevenLabs WebRTC SDK for streaming voice
- Shadcn/ui components with dark mode

### Backend/AI Column:
- ✅ STT + NLU pipeline (ElevenLabs built-in + Web Speech API fallback)
- ✅ Voice agent uses same upsell engine as manual panel
- ✅ Natural-language interpretation → structured trip preferences
- ✅ **OpenAI GPT-4o-mini** for recommendation reasoning
- Supabase Edge Functions (serverless backend)
- SIXT API integration for real booking management

### Architecture Flow:
```
Voice Input → STT (ElevenLabs) → Agent Processing →
OpenAI Reasoning (Upsell Engine) → Tool Calls →
Booking Updates → TTS → User Response
```

---

## How to Use These Diagrams

1. **Option 1 - Mermaid Live Editor**:
   - Go to https://mermaid.live/
   - Copy/paste the mermaid code
   - Export as SVG or PNG
   - Insert into Google Slides

2. **Option 2 - VS Code Extension**:
   - Install "Markdown Preview Mermaid Support"
   - Preview this file
   - Screenshot the rendered diagrams

3. **Option 3 - Online Tools**:
   - Use https://mermaid.ink/ to generate diagram URLs
   - Insert directly as images in slides

---

## Key Technical Points for Presentation

### Voice Agent Tools (6 Server + 2 Client):
**Server Tools** (call Supabase functions):
1. `get_current_booking` - Fetch booking details
2. `get_options` - Get vehicles/protections/addons
3. `get_recommendations` - AI-powered suggestions via OpenAI
4. `add_to_booking` - Store user selections
5. `get_weather` - Weather forecast for location
6. `get_pois` - Points of interest near destination

**Client Tools** (call frontend functions):
1. `navigateToBooking(tab?)` - Navigate to manual UI
2. `completeBooking()` - Finalize and confirm booking

### AI Stack:
- **Primary**: OpenAI GPT-4o-mini (voice agent recommendations)
- **Fallback**: Google Gemini via Lovable API (text mode only)
- **Voice**: ElevenLabs Conversational AI (STT + TTS + agent logic)

### Architecture Highlights:
- Unified PWA with seamless voice ↔ manual switching
- Real-time WebRTC voice streaming
- Serverless backend (Supabase Edge Functions)
- Direct SIXT API integration
- Context-aware AI recommendations
- Weather & POI intelligence for smarter upsells
