# ElevenLabs Agent Integration - Complete Guide

## Overview
This document describes the complete ElevenLabs conversational AI agent integration for SIXT Sense, including all tools, configuration, and recent fixes.

## What Was Fixed

### Critical Issues Resolved ✅

1. **Added Missing `getBookingId` Client Tool** (CRITICAL)
   - Location: `src/pages/Agent.tsx:439-453`
   - The agent's system prompt required this tool but it was missing
   - Now properly returns the booking ID when the agent requests it

2. **Fixed `get_pois` Location Parameter Mismatch** (CRITICAL)
   - Location: `supabase/functions/get-pois/index.ts`
   - Previously only accepted `{lat, lng}` object
   - Now accepts both string location names AND lat/lng objects
   - Auto-geocodes string locations using Open-Meteo API

3. **Aligned System Prompts** (HIGH)
   - Simplified frontend prompt (Agent.tsx:407-445)
   - Removed conflicting instructions between config and frontend
   - Clear tool documentation for the agent

4. **Added OpenAI API Support** (HIGH)
   - Location: `supabase/functions/booking-recommendations/index.ts`
   - Checks for `OPENAI_API_KEY` environment variable first
   - Falls back to Lovable API if OpenAI key not provided
   - Uses `gpt-4o-mini` model for cost-efficiency

5. **Widget Mode Fallback** (MEDIUM)
   - Location: `src/pages/Agent.tsx:131-140`
   - Automatically switches to SDK mode if widget script fails to load
   - Better user experience with no dead ends

6. **Improved Error Handling** (MEDIUM)
   - All client tools now show user-friendly error toasts
   - Console logs with debugging information
   - Clear error messages when items not found

7. **Removed Hardcoded Fallbacks** (MEDIUM)
   - Agent ID fallback removed from both configuration scripts
   - Fails explicitly if environment variables missing
   - Prevents accidental use of wrong agent

## How to Use Your OpenAI API Key

### Step 1: Add OpenAI Key to Environment

Edit `.env` file and uncomment/add your OpenAI key:

```bash
# Optional: Add your OpenAI API key here to use your own credits instead of Lovable
OPENAI_API_KEY=sk-your-actual-openai-key-here
```

### Step 2: Deploy to Supabase

The environment variable needs to be set in your Supabase project:

**Option A: Via Supabase Dashboard**
1. Go to https://supabase.com/dashboard/project/iuoezwzsptxzcwadgdqd/settings/functions
2. Add a new secret: `OPENAI_API_KEY` = `sk-your-key`
3. Redeploy your functions

**Option B: Via Supabase CLI**
```bash
supabase secrets set OPENAI_API_KEY=sk-your-key
```

### Step 3: Verify It's Working

Check the logs when the recommendation function runs:
```bash
supabase functions logs booking-recommendations
```

You should see:
```
Using OpenAI for AI recommendations
Making request to OpenAI with model gpt-4o-mini
```

## Architecture

### Server Tools (6 total)
Configured via `scripts/configure-elevenlabs-agent.ts`:

1. **get_booking** - Fetch booking details from SIXT API
   - Endpoint: `/sixt-booking`
   - Parameters: `action` (string), `bookingId` (string)

2. **get_options** - Get available upgrades
   - Endpoint: `/sixt-options`
   - Parameters: `bookingId` (string), `type` (vehicles|protections|addons)

3. **get_recommendations** - AI-powered personalized suggestions
   - Endpoint: `/booking-recommendations`
   - Parameters: `bookingId` (string), `bookingData` (object)
   - Uses OpenAI or Lovable based on environment

4. **add_to_booking** - Add upgrade to booking
   - Endpoint: `/sixt-assign`
   - Parameters: `bookingId` (string), `type` (vehicle|protection|addon), `itemId` (string)

5. **get_weather** - Weather forecast for location
   - Endpoint: `/get-weather`
   - Parameters: `location` (string)

6. **get_pois** - Points of interest near location
   - Endpoint: `/get-pois`
   - Parameters: `location` (string OR {lat, lng})

### Client Tools (6 total)
Defined in `src/pages/Agent.tsx`:

1. **getBookingId** - Get current booking ID
2. **showVehicle** - Display vehicle upgrade dialog
3. **showProtection** - Display protection package dialog
4. **showAddon** - Display add-on dialog
5. **enableContinue** - Enable continue button
6. **goToBooking** - Navigate to full booking page

## Agent Workflow

```
1. User loads /agent?id=BOOKING_ID
2. Frontend fetches booking data + recommendations
3. User clicks voice orb
4. Agent starts conversation:
   a. Calls getBookingId() to get booking ID
   b. Calls get_recommendations() for AI suggestions
   c. Engages in conversation about trip
   d. Calls showVehicle/showProtection/showAddon to display upgrades
   e. User accepts/declines offers
   f. Agent calls enableContinue() when done
5. User clicks "View Full Booking Page"
6. Navigates to /booking with accepted offers
```

## Configuration Scripts

### Configure Agent Tools
```bash
npm run configure-agent
```
This creates all 6 server tools and attaches them to your ElevenLabs agent.

### Verify Agent Configuration
```bash
npm run verify-agent
```
This checks that all tools are properly configured and displays:
- Agent name and ID
- List of configured tools with URLs
- System prompt preview

## Development Mode vs Widget Mode

### SDK Mode (Default)
- Uses `@elevenlabs/react` npm package
- Full control over UI and conversation
- Shows voice orb with connection status
- Best for development and customization

### Widget Mode
- Uses ElevenLabs embedded widget
- Simpler integration
- Less control over UI
- Auto-falls back to SDK mode if script fails

Toggle between modes using the switch on `/agent` page.

## Testing the Integration

### 1. Test with a Real Booking ID
```
http://localhost:5173/agent?id=WS9pDpdsiaHbK3pYDApn
```

### 2. Check Console for Logs
- Tool calls from agent
- Client tool responses
- Booking data loading
- Recommendation generation

### 3. Verify Agent Tools Work
- Agent should call getBookingId first
- Then call get_recommendations
- Should display vehicle/protection/addon dialogs
- Should handle not-found errors gracefully

### 4. Test Error Cases
- Invalid booking ID → Shows error toast
- Invalid vehicle ID → Shows "Vehicle not found" error
- Widget load failure → Auto-switches to SDK mode
- Missing API keys → Clear error messages

## Cost Optimization

### Using OpenAI (Recommended)
- Model: `gpt-4o-mini`
- Cost: ~$0.15 per 1M input tokens, ~$0.60 per 1M output tokens
- Typical recommendation: ~2,000 tokens = $0.001 per request
- Much cheaper than Lovable credits

### Using Lovable (Fallback)
- Model: `google/gemini-2.5-flash`
- Uses your Lovable credits
- Good for development/testing
- Switch to OpenAI for production

## Troubleshooting

### Agent doesn't respond
- Check browser console for errors
- Verify `VITE_ELEVENLABS_AGENT_ID` is set
- Check microphone permissions
- Try refreshing the page

### "Vehicle not found" errors
- Check that recommendation returns valid vehicle IDs
- Verify IDs match between SIXT API and recommendations
- Check console for available IDs list

### Widget fails to load
- Should auto-fallback to SDK mode
- Check network tab for script loading
- Verify agent ID is correct

### Recommendations not working
- Check OPENAI_API_KEY or LOVABLE_API_KEY is set in Supabase
- View function logs: `supabase functions logs booking-recommendations`
- Verify booking data is being passed correctly

## API Rate Limits

### SIXT API
- No documented rate limits
- Use caching for frequently accessed data

### OpenAI API
- Tier-based limits (see https://platform.openai.com/account/limits)
- gpt-4o-mini has high limits
- Implement retry logic if needed

### ElevenLabs API
- Check your plan limits at https://elevenlabs.io/app/subscription
- Voice minutes counted per conversation
- Tool calls don't count toward minutes

## Security Notes

1. **API Keys**
   - Never commit API keys to git
   - Use environment variables only
   - Supabase secrets for server-side keys

2. **Agent ID**
   - Not a secret but keep in .env for consistency
   - Can be public-facing

3. **CORS**
   - All Supabase functions have CORS enabled
   - Only for your domain in production

## Next Steps

### Recommended Improvements
1. Add caching for booking data to reduce API calls
2. Implement rate limiting on recommendation endpoint
3. Add analytics for agent conversations
4. A/B test different prompts for better conversion
5. Add conversation transcript storage
6. Implement fallback responses if APIs fail

### Monitoring
1. Set up Sentry for error tracking
2. Log successful vs failed tool calls
3. Track conversion rate (offers shown → offers accepted)
4. Monitor API costs (OpenAI usage)

## Support

- ElevenLabs Docs: https://elevenlabs.io/docs/conversational-ai
- OpenAI Docs: https://platform.openai.com/docs
- Supabase Docs: https://supabase.com/docs

## Version History

### v1.1.0 (2025-11-22)
- Added getBookingId client tool
- Fixed get_pois location parameter handling
- Added OpenAI API support
- Improved error handling across all tools
- Widget mode auto-fallback
- Aligned system prompts
- Removed hardcoded fallbacks

### v1.0.0 (Initial)
- Basic ElevenLabs integration
- 6 server tools + 5 client tools
- SDK and Widget mode support
