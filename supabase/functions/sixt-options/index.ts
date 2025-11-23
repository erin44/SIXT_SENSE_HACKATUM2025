import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SIXT_API_BASE = 'https://hackatum25.sixt.io';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { bookingId, type } = await req.json();

    if (!bookingId || !type) {
      throw new Error('bookingId and type are required');
    }

    let endpoint = '';
    switch (type) {
      case 'vehicles':
        endpoint = `/api/booking/${bookingId}/vehicles`;
        break;
      case 'protections':
        endpoint = `/api/booking/${bookingId}/protections`;
        break;
      case 'addons':
        endpoint = `/api/booking/${bookingId}/addons`;
        break;
      default:
        throw new Error('Invalid type. Must be vehicles, protections, or addons');
    }

    console.log(`Fetching ${type} for booking ${bookingId}`);
    const response = await fetch(`${SIXT_API_BASE}${endpoint}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`SIXT API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    console.log(`${type} fetched:`, data);

    return new Response(JSON.stringify({ data }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in sixt-options:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
