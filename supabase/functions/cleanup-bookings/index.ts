import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.84.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const SIXT_API_BASE = 'https://hackatum25.sixt.io'

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    console.log('Starting booking cleanup process...');

    // Fetch all bookings from database
    const { data: bookings, error: fetchError } = await supabaseClient
      .from('bookings')
      .select('id, booking_id');

    if (fetchError) {
      console.error('Error fetching bookings:', fetchError);
      throw fetchError;
    }

    console.log(`Found ${bookings?.length || 0} bookings in database`);

    const results = {
      total: bookings?.length || 0,
      verified: 0,
      deleted: 0,
      errors: [] as string[],
    };

    // Check each booking against SIXT API
    for (const booking of bookings || []) {
      console.log(`Checking booking: ${booking.booking_id}`);
      
      try {
        const response = await fetch(`${SIXT_API_BASE}/api/booking/${booking.booking_id}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });

        // If booking exists (status 200), keep it
        if (response.ok) {
          console.log(`✓ Booking ${booking.booking_id} exists in SIXT API`);
          results.verified++;
        } 
        // If booking doesn't exist (404) or other error, delete it
        else {
          console.log(`✗ Booking ${booking.booking_id} not found in SIXT API (${response.status}), deleting...`);
          
          const { error: deleteError } = await supabaseClient
            .from('bookings')
            .delete()
            .eq('id', booking.id);

          if (deleteError) {
            console.error(`Failed to delete booking ${booking.booking_id}:`, deleteError);
            results.errors.push(`Failed to delete ${booking.booking_id}: ${deleteError.message}`);
          } else {
            console.log(`Successfully deleted booking ${booking.booking_id}`);
            results.deleted++;
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error(`Error checking booking ${booking.booking_id}:`, error);
        results.errors.push(`Error checking ${booking.booking_id}: ${errorMessage}`);
      }

      // Add a small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    console.log('Cleanup complete:', results);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Database cleanup completed',
        results,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error in cleanup-bookings:', error);
    return new Response(
      JSON.stringify({ 
        error: errorMessage,
        success: false,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
