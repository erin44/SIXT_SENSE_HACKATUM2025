/**
 * Verify ElevenLabs Agent Tools Configuration
 *
 * This script checks that all tools are properly configured on the ElevenLabs agent.
 */

import { config } from 'dotenv';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

config({ path: resolve(__dirname, '../.env') });

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_KEY || '';
const AGENT_ID = process.env.VITE_ELEVENLABS_AGENT_ID || '';

if (!ELEVENLABS_API_KEY) {
  console.error('❌ ELEVENLABS_KEY not found in environment');
  process.exit(1);
}

if (!AGENT_ID) {
  console.error('❌ VITE_ELEVENLABS_AGENT_ID not found in environment');
  process.exit(1);
}

async function verifyAgentTools() {
  console.log('🔍 Verifying ElevenLabs Agent Configuration\n');
  console.log(`Agent ID: ${AGENT_ID}\n`);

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

    console.log('✅ Agent Details:');
    console.log(`   Name: ${agent.name || 'Unknown'}`);
    console.log(`   ID: ${agent.agent_id || agent.id}`);
    console.log(`   Model: ${agent.conversation_config?.agent?.language_model?.model_id || 'Default'}\n`);

    console.log('🔧 Configured Tools:');
    const toolIds = agent.conversation_config?.agent?.prompt?.tool_ids || agent.tool_ids || agent.tools || [];
    console.log('   tool_ids location:', agent.conversation_config?.agent?.prompt?.tool_ids ? 'prompt.tool_ids' : 'root level');
    console.log('   tool_ids:', toolIds);

    if (!toolIds || toolIds.length === 0) {
      console.log('   ⚠️  No tools configured!\n');
      console.log('   Run: npm run configure-agent');
      return;
    }

    console.log(`   Total: ${toolIds.length} tools\n`);

    // Fetch details for each tool
    for (const toolId of toolIds) {
      try {
        const toolResponse = await fetch(`https://api.elevenlabs.io/v1/convai/tools/${toolId}`, {
          headers: {
            'xi-api-key': ELEVENLABS_API_KEY,
          },
        });

        if (toolResponse.ok) {
          const tool = await toolResponse.json();
          const toolName = tool.tool_config?.name || tool.name || 'Unknown';
          const toolType = tool.tool_config?.type || tool.type || 'webhook';
          const toolUrl = tool.tool_config?.api_schema?.url || tool.config?.url || 'N/A';
          console.log(`   ✅ ${toolName}`);
          console.log(`      Type: ${toolType}`);
          console.log(`      URL: ${toolUrl}`);
          console.log('');
        } else {
          console.log(`   ⚠️  Tool ${toolId} - Failed to fetch details`);
        }
      } catch (error) {
        console.log(`   ⚠️  Tool ${toolId} - Error: ${error}`);
      }
    }

    console.log('\n📝 System Prompt Preview:');
    const prompt = agent.conversation_config?.agent?.prompt?.prompt || 'No prompt configured';
    const previewLength = 200;
    console.log(`   ${prompt.substring(0, previewLength)}${prompt.length > previewLength ? '...' : ''}\n`);

    console.log('🎉 Verification Complete!');
    console.log(`\n🔗 View agent in dashboard: https://elevenlabs.io/app/conversational-ai/${AGENT_ID}`);

  } catch (error) {
    console.error('❌ Verification failed:', error);
    process.exit(1);
  }
}

verifyAgentTools();
