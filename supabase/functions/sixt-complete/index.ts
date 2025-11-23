import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    );

    // Parse request body safely
    let requestBody;
    try {
      const bodyText = await req.text();
      requestBody = bodyText ? JSON.parse(bodyText) : {};
    } catch (e) {
      console.error('Failed to parse request body:', e);
      throw new Error('Invalid request body');
    }

    const { bookingId, selectedVehicleData, selectedProtectionData, selectedAddonsData, totalPrice } = requestBody;

    if (!bookingId) {
      throw new Error('bookingId is required');
    }

    // First verify the booking exists in DB
    console.log(`✅ Step 1: Verifying booking ${bookingId} exists in database`);
    const { data: existingBooking, error: checkError } = await supabaseClient
      .from('bookings')
      .select()
      .eq('booking_id', bookingId)
      .maybeSingle();

    if (checkError) {
      console.error('❌ Database check error:', checkError);
      throw new Error(`Database error while checking booking: ${checkError.message}`);
    }

    if (!existingBooking) {
      console.error(`❌ Booking ${bookingId} not found in database`);
      throw new Error(`Booking ${bookingId} not found in database. Please create the booking first.`);
    }

    console.log(`✅ Booking found in DB:`, existingBooking);

    // Step 2: Update database FIRST (fail-forward approach)
    // This ensures we capture user selections even if SIXT API fails
    console.log(`✅ Step 2: Updating database with selections`);
    const updateData: any = { status: 'completed' };

    if (selectedVehicleData) {
      updateData.selected_vehicle_data = selectedVehicleData;
      updateData.selected_vehicle_id = selectedVehicleData.id;
      console.log(`  - Vehicle: ${selectedVehicleData.name} (${selectedVehicleData.id})`);
    }
    if (selectedProtectionData) {
      updateData.selected_protection_data = selectedProtectionData;
      updateData.selected_protection_id = selectedProtectionData.id;
      console.log(`  - Protection: ${selectedProtectionData.name} (${selectedProtectionData.id})`);
    }
    if (selectedAddonsData && selectedAddonsData.length > 0) {
      updateData.selected_addons = selectedAddonsData;
      console.log(`  - Addons: ${selectedAddonsData.length} items`);
    }
    if (totalPrice !== undefined) {
      updateData.total_price = totalPrice;
      console.log(`  - Total price: €${totalPrice}`);
    }

    const { data, error } = await supabaseClient
      .from('bookings')
      .update(updateData)
      .eq('booking_id', bookingId)
      .select()
      .single();

    if (error) {
      console.error('❌ CRITICAL: Database update failed:', error);
      throw new Error(`Failed to update booking in database: ${error.message}`);
    }

    console.log(`✅ Database updated successfully! Booking status: ${data.status}`);

    // Step 3: Try to complete via SIXT API (non-blocking - log warnings but don't fail)
    console.log(`✅ Step 3: Attempting to complete booking via SIXT API (optional)`);
    let sixtResponse = null;
    let sixtApiWarning = null;

    try {
      // First verify booking exists in SIXT system
      const verifyResponse = await fetch(`${SIXT_API_BASE}/api/booking/${bookingId}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!verifyResponse.ok) {
        const errorText = await verifyResponse.text();
        sixtApiWarning = `SIXT API verification failed (${verifyResponse.status}): ${errorText}`;
        console.warn(`⚠️ ${sixtApiWarning}`);
      } else {
        // Try to complete the booking
        const response = await fetch(`${SIXT_API_BASE}/api/booking/${bookingId}/complete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });

        if (!response.ok) {
          const errorText = await response.text();
          sixtApiWarning = `SIXT API completion endpoint returned ${response.status}: ${errorText}`;
          console.warn(`⚠️ ${sixtApiWarning}`);

          // Common case: booking already completed, which is fine
          if (response.status === 400 && errorText.includes('already')) {
            console.log(`ℹ️ Booking was already completed in SIXT system - this is OK`);
            sixtApiWarning = null; // Don't treat as warning
          }
        } else {
          const completeText = await response.text();
          try {
            sixtResponse = completeText ? JSON.parse(completeText) : {};
            console.log('✅ SIXT API completion successful:', sixtResponse);
          } catch (e) {
            console.warn('⚠️ Failed to parse SIXT response:', completeText);
          }
        }
      }
    } catch (sixtError) {
      sixtApiWarning = `SIXT API error: ${sixtError instanceof Error ? sixtError.message : String(sixtError)}`;
      console.warn(`⚠️ ${sixtApiWarning}`);
      // Don't throw - we already updated DB successfully
    }

    // Return success since DB update succeeded
    console.log(`✅ Booking completion successful! Returning booking data.`);
    return new Response(JSON.stringify({
      booking: data,
      sixtResponse,
      sixtApiWarning // Include warning if SIXT API had issues, but don't fail the request
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in sixt-complete:', error);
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
