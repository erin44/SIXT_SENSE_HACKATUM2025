# ElevenLabs Agent Configuration Scripts

Automate configuration of your ElevenLabs conversational AI agent using the API.

---

## Quick Start

### Option 1: Run with npm (Recommended)

```bash
npm run configure-agent
```

### Option 2: Run directly

```bash
npx tsx scripts/configure-elevenlabs-agent.ts
```

---

## What It Does

This script automatically:

1. ✅ Creates all server tools (webhooks) on your ElevenLabs agent
2. ✅ Configures proper authentication headers
3. ✅ Sets up parameter schemas
4. ✅ Updates the agent's system prompt
5. ✅ Lists existing tools before making changes

**Tools Created:**
- `get_booking` - Fetch booking details
- `get_options` - Get available upgrades
- `get_recommendations` - Get AI suggestions
- `add_to_booking` - Add items to booking
- `get_weather` - Get weather for location
- `get_pois` - Get points of interest

---

## Prerequisites

Make sure your `.env` file has:

```env
ELEVENLABS_KEY=sk_your_key_here
VITE_ELEVENLABS_AGENT_ID=agent_1901kanjh8q8fy6v6dta1apdatkp
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_anon_key
```

---

## Installation

1. Install TypeScript execution tool:

```bash
npm install -D tsx
```

2. Add script to `package.json`:

```json
{
  "scripts": {
    "configure-agent": "tsx scripts/configure-elevenlabs-agent.ts"
  }
}
```

---

## Usage

### Configure Agent

```bash
npm run configure-agent
```

**Output:**
```
🚀 ElevenLabs Agent Configuration

Agent ID: agent_1901kanjh8q8fy6v6dta1apdatkp
Supabase URL: https://iuoezwzsptxzcwadgdqd.supabase.co/functions/v1

📋 Fetching existing tools...
📊 Agent: SIXT Upgrade Assistant
🔧 Existing tools: 0

📦 Creating tools...

📝 Creating tool: get_booking...
✅ Created tool: get_booking (ID: tool_abc123)

📝 Creating tool: get_options...
✅ Created tool: get_options (ID: tool_def456)

📝 Creating tool: get_recommendations...
✅ Created tool: get_recommendations (ID: tool_ghi789)

📝 Creating tool: add_to_booking...
✅ Created tool: add_to_booking (ID: tool_jkl012)

📝 Creating tool: get_weather...
✅ Created tool: get_weather (ID: tool_mno345)

📝 Creating tool: get_pois...
✅ Created tool: get_pois (ID: tool_pqr678)

📝 Updating agent system prompt...
✅ System prompt updated

✅ Configuration complete!

🎉 Your agent is ready at: https://elevenlabs.io/app/agents/agents/agent_1901kanjh8q8fy6v6dta1apdatkp

Next steps:
1. Test the agent in the ElevenLabs dashboard
2. Test in your app at /agent?id=YOUR_BOOKING_ID
3. Toggle to Widget Mode to see it in action
```

---

## Script Details

### Tool Configuration

Each tool is configured with:
- **Name**: Unique identifier for the tool
- **Description**: Helps the LLM know when to use it
- **URL**: Your Supabase function endpoint
- **Method**: HTTP method (POST)
- **Headers**: Authorization and Content-Type
- **Parameters**: Input schema with types and descriptions

### Authentication

All tools use the same authentication:
```
Authorization: Bearer YOUR_SUPABASE_ANON_KEY
Content-Type: application/json
```

### System Prompt

The script also updates the agent's system prompt with:
- Conversation workflow
- Tool usage instructions
- Style guidelines
- Example conversations
- Important rules

---

## Customization

### Add More Tools

Edit `scripts/configure-elevenlabs-agent.ts`:

```typescript
const tools: ToolConfig[] = [
  // ... existing tools
  {
    name: 'your_new_tool',
    description: 'What this tool does',
    url: `${SUPABASE_URL}/your-function`,
    method: 'POST',
    parameters: [
      {
        name: 'param1',
        type: 'string',
        description: 'What this parameter does',
        required: true,
      },
    ],
  },
];
```

### Update System Prompt

Modify the `systemPrompt` variable in `updateAgentPrompt()` function.

---

## Troubleshooting

### Authentication Error

```
❌ API error: 401 - Unauthorized
```

**Fix**: Check your `ELEVENLABS_KEY` in `.env`

### Agent Not Found

```
❌ API error: 404 - Agent not found
```

**Fix**: Verify `VITE_ELEVENLABS_AGENT_ID` in `.env`

### Tool Creation Failed

```
❌ Failed to create tool: API error
```

**Fix**:
- Check Supabase function URLs are correct
- Verify `VITE_SUPABASE_PUBLISHABLE_KEY` is set
- Ensure functions are deployed

### Rate Limiting

The script adds 500ms delays between requests to avoid rate limits. If you still hit limits, increase the delay:

```typescript
await new Promise(resolve => setTimeout(resolve, 1000)); // 1 second
```

---

## API Documentation

### ElevenLabs API Endpoints Used

**Create Tool:**
```
POST https://api.elevenlabs.io/v1/convai/agents/{agent_id}/tools
```

**Update Agent:**
```
PATCH https://api.elevenlabs.io/v1/convai/agents/{agent_id}
```

**Get Agent:**
```
GET https://api.elevenlabs.io/v1/convai/agents/{agent_id}
```

**Headers:**
```
xi-api-key: YOUR_ELEVENLABS_KEY
Content-Type: application/json
```

---

## Advanced Usage

### List Tools Only

```typescript
// Add to package.json scripts:
"list-tools": "tsx -e \"import('./scripts/configure-elevenlabs-agent.ts').then(m => m.listExistingTools())\""
```

### Update Prompt Only

```typescript
// Add to package.json scripts:
"update-prompt": "tsx -e \"import('./scripts/configure-elevenlabs-agent.ts').then(m => m.updateAgentPrompt())\""
```

### Dry Run

Modify the script to log what it would do without making changes:

```typescript
const DRY_RUN = true;

async function createTool(tool: ToolConfig) {
  console.log(`Would create tool: ${tool.name}`);
  if (DRY_RUN) return;
  // ... actual creation code
}
```

---

## Benefits of Automation

✅ **Consistent Configuration**: Same settings every time
✅ **Version Control**: Track tool configurations in git
✅ **Fast Updates**: Modify all tools at once
✅ **Easy Replication**: Clone agent configuration to another agent
✅ **Documentation**: Code is self-documenting

---

## Related Files

- `scripts/configure-elevenlabs-agent.ts` - Main configuration script
- `ELEVENLABS_AGENT_SETUP.md` - Manual configuration guide (fallback)
- `ELEVENLABS_UI_GUIDE.md` - UI configuration walkthrough
- `QUICKSTART.md` - Quick start for both methods

---

## Next Steps

After running the script:

1. **Verify Configuration**
   - Go to https://elevenlabs.io/app/agents/agents/YOUR_AGENT_ID
   - Check that all tools appear under "Tools" tab
   - Verify system prompt under "Agent" tab

2. **Test Tools**
   - Use the "Test" button in ElevenLabs dashboard
   - Try: "My booking ID is WS9pDpdsiaHbK3pYDApn"
   - Verify tools are being called

3. **Test in App**
   - Navigate to `/agent?id=BOOKING_ID`
   - Toggle to Widget Mode
   - Test voice conversation

4. **Iterate**
   - Modify `systemPrompt` as needed
   - Re-run script to update
   - Test again

---

**Last Updated**: 2025-01-22
**Status**: Ready to use
**Setup Time**: < 1 minute
