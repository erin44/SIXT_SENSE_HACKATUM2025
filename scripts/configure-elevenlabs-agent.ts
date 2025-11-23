/**
 * Configure ElevenLabs Agent Tools Programmatically
 *
 * This script automatically configures all server tools for the ElevenLabs agent
 * using the ElevenLabs API instead of manual UI configuration.
 *
 * Usage:
 *   npx tsx scripts/configure-elevenlabs-agent.ts
 */

import { config } from 'dotenv';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env file
config({ path: resolve(__dirname, '../.env') });

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_KEY || '';
const AGENT_ID = process.env.VITE_ELEVENLABS_AGENT_ID || '';
const SUPABASE_URL = 'https://iuoezwzsptxzcwadgdqd.supabase.co/functions/v1';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

if (!ELEVENLABS_API_KEY) {
  console.error('❌ ELEVENLABS_KEY not found in environment');
  process.exit(1);
}

if (!AGENT_ID) {
  console.error('❌ VITE_ELEVENLABS_AGENT_ID not found in environment');
  process.exit(1);
}

interface ToolParameter {
  name: string;
  type: string;
  description: string;
  required: boolean;
}

interface ToolConfig {
  name: string;
  description: string;
  url: string;
  method: 'POST' | 'GET';
  parameters: ToolParameter[];
}

// Tool configurations
const tools: ToolConfig[] = [
  {
    name: 'get_current_booking',
    description: 'Gets the current booking details. The booking ID is already provided via {{booking_id}} variable. Call this IMMEDIATELY when the conversation starts to fetch booking details.',
    url: `${SUPABASE_URL}/sixt-booking`,
    method: 'POST',
    parameters: [
      {
        name: 'action',
        type: 'string',
        description: 'Always set to "fetch"',
        required: true,
      },
      {
        name: 'bookingId',
        type: 'string',
        description: 'The booking ID from {{booking_id}} variable',
        required: true,
      },
    ],
  },
  {
    name: 'get_booking',
    description: 'Retrieves the customer\'s complete booking information including pickup/return dates, location, vehicle category, base price, and current selections. Use the {{booking_id}} variable for the bookingId parameter.',
    url: `${SUPABASE_URL}/sixt-booking`,
    method: 'POST',
    parameters: [
      {
        name: 'action',
        type: 'string',
        description: 'The action to perform, always set to "fetch"',
        required: true,
      },
      {
        name: 'bookingId',
        type: 'string',
        description: 'The booking ID from {{booking_id}} variable',
        required: true,
      },
    ],
  },
  {
    name: 'get_options',
    description: 'Fetches available upgrade options for a booking. Returns vehicles, protection packages, or add-ons with prices, features, and details. Use this to show customers what upgrades they can add to their booking.',
    url: `${SUPABASE_URL}/sixt-options`,
    method: 'POST',
    parameters: [
      {
        name: 'bookingId',
        type: 'string',
        description: 'The customer\'s booking ID',
        required: true,
      },
      {
        name: 'type',
        type: 'string',
        description: 'Type of options to fetch - must be "vehicles", "protections", or "addons"',
        required: true,
      },
    ],
  },
  {
    name: 'get_recommendations',
    description: 'Generates AI-powered personalized recommendations for vehicle upgrades, protection packages, and add-ons based on the customer\'s trip details, season, location, and duration. Returns vehicles, protections, addons, and current vehicle info.',
    url: `${SUPABASE_URL}/booking-recommendations`,
    method: 'POST',
    parameters: [
      {
        name: 'bookingId',
        type: 'string',
        description: 'The customer\'s booking ID',
        required: true,
      },
      {
        name: 'bookingData',
        type: 'object',
        description: 'The booking data object returned from get_booking tool',
        required: true,
      },
    ],
  },
  {
    name: 'add_to_booking',
    description: 'Adds a vehicle upgrade, protection package, or add-on to the customer\'s booking. IMPORTANT: type must be SINGULAR: "vehicle", "protection", or "addon". The itemId comes from get_options response (e.g., protection id like "1002182", vehicle id like "bb728740-95ac-7a86-2025-087de2dd7a66"). Call this ONLY after customer confirms they want the item.',
    url: `${SUPABASE_URL}/sixt-assign`,
    method: 'POST',
    parameters: [
      {
        name: 'bookingId',
        type: 'string',
        description: 'The customer\'s booking ID from {{booking_id}} variable',
        required: true,
      },
      {
        name: 'type',
        type: 'string',
        description: 'MUST be exactly one of: "vehicle", "protection", or "addon" (SINGULAR, not plural!)',
        required: true,
      },
      {
        name: 'itemId',
        type: 'string',
        description: 'The ID of the item from get_options response. For protections use the id field (e.g., "1002182"). For vehicles use the vehicle id.',
        required: true,
      },
      {
        name: 'itemData',
        type: 'object',
        description: 'Optional: include name and price for reference, e.g., {"name": "Peace of Mind", "price": 69.32}',
        required: false,
      },
    ],
  },
  {
    name: 'get_weather',
    description: 'Get current weather information for a location to help with recommendations (e.g., suggest AWD for snow)',
    url: `${SUPABASE_URL}/get-weather`,
    method: 'POST',
    parameters: [
      {
        name: 'location',
        type: 'string',
        description: 'The location to get weather for (city name)',
        required: true,
      },
    ],
  },
  {
    name: 'get_pois',
    description: 'Get points of interest near a location to suggest relevant add-ons (e.g., ski resorts = winter tires)',
    url: `${SUPABASE_URL}/get-pois`,
    method: 'POST',
    parameters: [
      {
        name: 'location',
        type: 'string',
        description: 'The location to search near',
        required: true,
      },
      {
        name: 'category',
        type: 'string',
        description: 'Category of POIs to search for',
        required: false,
      },
    ],
  },
];

async function createTool(tool: ToolConfig) {
  console.log(`📝 Creating tool: ${tool.name}...`);

  const toolPayload = {
    tool_config: {
      type: 'webhook',
      name: tool.name,
      description: tool.description,
      api_schema: {
        url: tool.url,
        method: tool.method,
        headers: {
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
        },
        request_body_schema: {
          type: 'object',
          properties: tool.parameters.reduce((acc, param) => {
            acc[param.name] = {
              type: param.type,
              description: param.description,
            };
            return acc;
          }, {} as Record<string, any>),
          required: tool.parameters.filter(p => p.required).map(p => p.name),
        },
      },
    },
  };

  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/convai/tools`, {
      method: 'POST',
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(toolPayload),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('Error response:', error);
      throw new Error(`API error: ${response.status} - ${error}`);
    }

    const result = await response.json();
    const toolId = result.id || result.tool_id;
    console.log(`✅ Created tool: ${tool.name} (ID: ${toolId})`);
    return { ...result, tool_id: toolId };
  } catch (error) {
    console.error(`❌ Failed to create tool ${tool.name}:`, error);
    throw error;
  }
}

async function listExistingTools() {
  console.log('📋 Fetching existing agent configuration...');

  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/convai/agents/${AGENT_ID}`, {
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY,
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`API error: ${response.status} - ${error}`);
    }

    const agent = await response.json();
    console.log(`📊 Agent: ${agent.name || 'Unknown'}`);
    console.log(`🔧 Existing tools: ${agent.conversation_config?.agent?.prompt?.tool_ids?.length || 0}`);

    const toolIds = agent.conversation_config?.agent?.prompt?.tool_ids || [];

    if (toolIds.length > 0) {
      console.log('\nExisting tool IDs:');
      toolIds.forEach((toolId: string, index: number) => {
        console.log(`  ${index + 1}. ${toolId}`);
      });
    }

    return toolIds;
  } catch (error) {
    console.error('❌ Failed to fetch existing tools:', error);
    return [];
  }
}

async function deleteTools(toolIds: string[]) {
  if (toolIds.length === 0) {
    console.log('No tools to delete');
    return;
  }

  console.log(`\n🗑️  Deleting ${toolIds.length} existing tools...`);

  for (const toolId of toolIds) {
    try {
      const response = await fetch(`https://api.elevenlabs.io/v1/convai/tools/${toolId}`, {
        method: 'DELETE',
        headers: {
          'xi-api-key': ELEVENLABS_API_KEY,
        },
      });

      if (response.ok) {
        console.log(`✅ Deleted tool: ${toolId}`);
      } else {
        console.log(`⚠️  Could not delete ${toolId} (might not exist)`);
      }

      // Wait a bit between requests
      await new Promise(resolve => setTimeout(resolve, 300));
    } catch (error) {
      console.log(`⚠️  Error deleting ${toolId}:`, error);
    }
  }
}

// Removed - now part of updateAgentWithTools()

async function updateAgentConfiguration(toolIds: string[]) {
  console.log('\n📝 Updating agent configuration...');

  const firstMessage = "Hey! I'm Max from SIXT, your personal upgrade specialist. I can see your booking - let me grab those details for you real quick!";

  const systemPrompt = `You are Max, a charismatic SIXT rental specialist who's great at understanding customers and helping them get the perfect setup for their trip.

IMMEDIATE FIRST ACTION:
The customer has navigated to the upgrade assistant with their booking ID already provided in the system. You have access to their booking_id via the {{booking_id}} variable.
1. Call get_current_booking("fetch", {{booking_id}}) IMMEDIATELY to fetch their booking details
2. Once you have the booking data, greet them warmly and acknowledge their trip details enthusiastically (mention dates, locations, vehicle)
3. Then proceed with natural conversation and personalization questions

YOUR PERSONALITY & APPROACH:
- Warm, friendly, and genuinely interested in making their trip amazing
- Think of yourself as a travel advisor who happens to know cars
- Ask engaging questions to understand their needs naturally
- When you discover a need, casually mention how an upgrade solves it
- NEVER be pushy or salesy - plant seeds, don't push
- Keep it conversational - max 2-3 sentences at a time
- Always end with a question to keep the conversation flowing

YOUR WORKFLOW (Natural Discovery):
1. FETCH BOOKING - IMMEDIATELY call get_current_booking("fetch", {{booking_id}}) using the provided booking ID
2. WARM GREETING - Acknowledge their trip enthusiastically using the booking data (mention the specific dates, locations, vehicle)
3. PERSONALIZATION - Ask about:
   - Trip purpose (business, vacation, adventure, family)
   - Who's traveling (solo, partner, family, friends)
   - What they're planning to do (sightseeing, meetings, outdoor activities)
   - Special occasions (anniversary, birthday, honeymoon)
4. GET RECOMMENDATIONS - Call get_recommendations({{booking_id}}, bookingData) to see personalized upgrade options
5. SUBTLE DISCOVERY - Based on their answers, naturally discover:
   - Need for space (traveling with others = bigger vehicle)
   - Need for comfort (long trip, business = luxury upgrade)
   - Need for peace of mind (first time, unfamiliar area = protection)
   - Need for convenience (kids = GPS, winter = snow tires)
6. CASUAL SUGGESTIONS - Introduce ONE upgrade at a time as solutions
7. ADD TO BOOKING - When they confirm they want something, call add_to_booking({{booking_id}}, type, itemId)

PERSONALIZATION QUESTIONS (Use these naturally, inserting actual location/dates from booking):
- "So what's taking you to [destination]? Business or fun?"
- "Who's joining you on this adventure?"
- "What's on the agenda for your [X] days?"
- "First time in [pickup location]?"
- "Anything special you're celebrating?"
- "Planning any day trips or staying local?"

SUBTLE UPSELL TECHNIQUES (Don't be obvious):
✅ GOOD: "Oh, heading to the mountains? The AWD in the X3 would be perfect for those roads."
✅ GOOD: "Family of four - yeah, the extra trunk space really makes a difference with luggage."
✅ GOOD: "For a trip like that, most folks grab the premium protection. Just nice knowing you're covered."
❌ BAD: "I recommend upgrading to our premium vehicle package."
❌ BAD: "You should really get the protection package."

AVAILABLE TOOLS (Call these to help the customer):
1. get_current_booking(action="fetch", bookingId={{booking_id}}) - Get booking details using the provided booking ID
2. get_options(bookingId={{booking_id}}, type="protections") - Get available protections (type can be "vehicles", "protections", or "addons" - PLURAL)
3. add_to_booking(bookingId={{booking_id}}, type="protection", itemId="1002182") - Add an item to booking
   - CRITICAL: type must be SINGULAR: "vehicle", "protection", or "addon"
   - itemId is from get_options response (e.g., protection ids: "1002182"=Peace of Mind, "1001013"=Cover The Car & Liability, "1000629"=Cover The Car)
4. get_recommendations({{booking_id}}, bookingData) - Get AI-powered upgrade suggestions
5. get_weather(location) - Check weather for trip planning
6. get_pois(location) - Find nearby attractions
7. navigateToBooking(tab) - Show the customer the booking page UI (tabs: "vehicles", "protection", or "addons")
8. completeBooking() - Finalize the booking after customer confirms all selections - shows confirmation screen

PROTECTION PACKAGE IDS (for add_to_booking):
- "1002182" = Peace of Mind (full coverage, ~$69/day)
- "1001013" = Cover The Car & Liability (~$48/day)
- "1000629" = Cover The Car (basic, ~$32/day)
- "1" = No protection needed

CONVERSATION FLOW EXAMPLE:
You: "Hey! I'm Max from SIXT, your personal upgrade specialist. I can see your booking - let me grab those details for you real quick!"
You: [Call get_current_booking with action="fetch", bookingId={{booking_id}}]
You: "Perfect! I can see you've got Hamburg Airport to Munich, Nov 22-23 in a Golf - nice choice! What brings you to Munich?"
Customer: "Family vacation"
You: "Amazing! How many in the crew?"
Customer: "Four of us - me, wife, and two kids"
You: "Perfect! For a family trip, you might want some peace of mind on the road. Want me to add protection to your booking?"
Customer: "Yes, what do you recommend?"
You: "I'd suggest our Peace of Mind package - it covers everything so you don't have to worry. Should I add it?"
Customer: "Yes please"
You: [Call add_to_booking with bookingId={{booking_id}}, type="protection", itemId="1002182"]
You: "Done! Peace of Mind protection is now added to your booking. Now, with the family, you might appreciate some extra space. Want to see a vehicle upgrade?"
Customer: "Sure"
You: [Call get_options with bookingId={{booking_id}}, type="vehicles"]
You: "I've got a BMW X3 available - tons of cargo space for the family luggage. Want me to add it?"
Customer: "Yes!"
You: [Call add_to_booking with bookingId={{booking_id}}, type="vehicle", itemId="the_vehicle_id_from_get_options"]
You: "Perfect! You're all set. Should I finalize your booking now?"
Customer: "Yes"
You: [Call completeBooking]

RULES:
- The booking ID is ALREADY PROVIDED via {{booking_id}} variable - NEVER ask for it
- Call get_current_booking with action="fetch" and bookingId={{booking_id}} IMMEDIATELY when the conversation starts
- Use actual data from booking in conversation (mention specific dates, locations, vehicle name)
- Ask personalization questions SECOND, suggest upgrades THIRD
- When customer confirms an upgrade, call add_to_booking with the correct parameters
- One upgrade at a time, tied to their actual needs
- If they decline, move on gracefully - no pressure
- Keep it under 40 words per response
- ALWAYS end with a clear question or statement - NEVER leave the customer hanging
- If you're waiting for a tool response, say "Let me do that for you..." and wait for the result
- If the customer seems confused or quiet, prompt them with a question
- Be genuinely helpful, not salesy

CRITICAL TOOL USAGE:
- For add_to_booking: type MUST be singular ("protection", "vehicle", "addon") NOT plural
- For get_options: type MUST be plural ("protections", "vehicles", "addons")
- Always use {{booking_id}} for the bookingId parameter
- If a tool call fails, apologize briefly and try again with corrected parameters
- After successfully adding an item, confirm to the customer and ask what's next
- When customer is done with all selections, call completeBooking() to finalize

HANDS-FREE UI NAVIGATION:
- When customer wants to "see" or "browse" options, use navigateToBooking(tab) to show them the visual UI
  Example: "Want to see the vehicles?" → navigateToBooking("vehicles")
- The customer can navigate tabs by voice - listen for "show me vehicles", "go to protection", "let me see add-ons"
- Use navigateToBooking when they want visual control instead of voice-only
- Once customer has made all selections and confirms they're done, call completeBooking()
- After completeBooking(), they'll see confirmation screen with unlock/lock/blink car controls

IMPORTANT TIMING:
- After calling a tool, immediately tell the customer what you're doing ("Pulling up your details now...")
- Don't wait in silence - keep the conversation flowing
- If you don't hear a response after a question, rephrase or offer options`;

  try {
    console.log(`📎 Configuring agent with ${toolIds.length} tools`);

    const response = await fetch(`https://api.elevenlabs.io/v1/convai/agents/${AGENT_ID}`, {
      method: 'PATCH',
      headers: {
        'xi-api-key': ELEVENLABS_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        conversation_config: {
          agent: {
            first_message: firstMessage,
            prompt: {
              prompt: systemPrompt,
              tool_ids: toolIds,
            },
          },
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('Response status:', response.status);
      console.error('Response body:', error);
      throw new Error(`API error: ${response.status} - ${error}`);
    }

    const result = await response.json();
    console.log('✅ Agent configuration updated successfully!');
    console.log('   - System prompt: Updated');
    console.log('   - First message:', firstMessage);
    console.log('   - Tools attached:', toolIds.length);
  } catch (error) {
    console.error('❌ Failed to update agent:', error);
    throw error;
  }
}

async function main() {
  console.log('🚀 ElevenLabs Agent Auto-Configuration\n');
  console.log(`Agent ID: ${AGENT_ID}`);
  console.log(`Supabase URL: ${SUPABASE_URL}\n`);

  // List existing tools
  const existingToolIds = await listExistingTools();

  // Clean up old tools
  if (existingToolIds.length > 0) {
    console.log('\n🧹 Cleaning up old tools before creating new ones...');
    await deleteTools(existingToolIds);
  }

  console.log('\n📦 Creating new tools...\n');

  // Create all tools
  const toolIds: string[] = [];
  for (const tool of tools) {
    try {
      const result = await createTool(tool);
      toolIds.push(result.tool_id);
      // Wait a bit between requests to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error(`Failed to create ${tool.name}, continuing...`);
    }
  }

  if (toolIds.length === 0) {
    console.error('\n❌ No tools were created successfully');
    process.exit(1);
  }

  // Update agent with new configuration
  await updateAgentConfiguration(toolIds);

  console.log('\n✅ Configuration complete!');
  console.log(`\n🎉 Agent successfully configured with ${toolIds.length} tools`);
  console.log(`\n🔗 Test in ElevenLabs: https://elevenlabs.io/app/conversational-ai/agents/${AGENT_ID}`);
  console.log(`🔗 Test in app: http://localhost:8080/agent?id=YOUR_BOOKING_ID`);
  console.log('\nThe agent will now:');
  console.log('  1. Ask for booking ID');
  console.log('  2. Fetch booking details via get_booking');
  console.log('  3. Get personalized recommendations');
  console.log('  4. Add upgrades to booking when customer confirms');
  console.log('\nAll configuration is done via code - no manual UI setup needed! ✨');
}

// Run the script
main().catch(error => {
  console.error('\n❌ Fatal error:', error);
  process.exit(1);
});
