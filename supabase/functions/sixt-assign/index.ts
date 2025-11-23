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

    let { bookingId, type, itemId, itemData } = await req.json();

    if (!bookingId || !type || !itemId) {
      throw new Error('bookingId, type, and itemId are required');
    }

    let endpoint = '';
    let updateField = {};

    switch (type) {
      case 'vehicle':
        endpoint = `/api/booking/${bookingId}/vehicles/${itemId}`;

        // If itemData is missing, we MUST fetch it to ensure DB consistency
        if (!itemData) {
          console.log(`⚠️ itemData missing for vehicle ${itemId}, fetching from SIXT API...`);
          try {
            const vehiclesResponse = await fetch(`${SIXT_API_BASE}/api/booking/${bookingId}/vehicles`);
            if (vehiclesResponse.ok) {
              const vehiclesData = await vehiclesResponse.json();
              if (vehiclesData.deals) {
                const deal = vehiclesData.deals.find((d: any) => d.vehicle.id === itemId);
                if (deal) {
                  // Construct itemData from deal
                  const vehicleCost = deal.vehicle.vehicleCost?.value || 0;
                  const price = (vehicleCost / 100) || deal.pricing.totalPrice?.amount || deal.pricing.displayPrice.amount;

                  itemData = {
                    id: deal.vehicle.id,
                    name: `${deal.vehicle.brand} ${deal.vehicle.model}`,
                    category: deal.vehicle.groupType,
                    price: price,
                    currency: deal.pricing.displayPrice.currency,
                    features: deal.vehicle.attributes?.map((a: any) => a.value) || [],
                    acrissCode: deal.vehicle.acrissCode,
                    image: deal.vehicle.images?.[0] || null,
                    passengersCount: deal.vehicle.passengersCount,
                    bagsCount: deal.vehicle.bagsCount,
                    transmissionType: deal.vehicle.transmissionType,
                    fuelType: deal.vehicle.fuelType,
                    isNewCar: deal.vehicle.isNewCar,
                  };
                  console.log('✅ Fetched and constructed itemData:', itemData);
                }
              }
            }
          } catch (fetchError) {
            console.error('❌ Failed to fetch vehicle details:', fetchError);
            // Continue without itemData, but warn
          }
        }

        updateField = {
          selected_vehicle_id: itemId,
          selected_vehicle_data: itemData,
        };
        break;
      case 'protection':
        endpoint = `/api/booking/${bookingId}/protections/${itemId}`;
        updateField = {
          selected_protection_id: itemId,
          selected_protection_data: itemData,
        };
        break;
      case 'addon':
        endpoint = `/api/booking/${bookingId}/addons/${itemId}`;
        // For addons, we need to append to the array
        const { data: currentBooking } = await supabaseClient
          .from('bookings')
          .select('selected_addons')
          .eq('booking_id', bookingId)
          .single();

        const currentAddons = currentBooking?.selected_addons || [];
        updateField = {
          selected_addons: [...currentAddons, { id: itemId, ...itemData }],
        };
        break;
      default:
        throw new Error('Invalid type. Must be vehicle, protection, or addon');
    }

    // Update our database FIRST (fail-forward approach)
    console.log(`Updating database for ${type} assignment: ${itemId}`);
    const { data, error } = await supabaseClient
      .from('bookings')
      .update(updateField)
      .eq('booking_id', bookingId)
      .select()
      .single();

    if (error) {
      console.error('❌ CRITICAL: Database error:', error);
      throw error;
    }

    console.log(`✅ Database updated successfully for ${type}`);

    // Try to assign via SIXT API (non-blocking - log warnings but don't fail)
    let sixtResponse = null;
    let sixtApiWarning = null;

    try {
      console.log(`Attempting SIXT API assignment: ${type} ${itemId} to booking ${bookingId}`);
      const response = await fetch(`${SIXT_API_BASE}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        sixtApiWarning = `SIXT API ${type} assignment failed (${response.status}): ${errorText}`;
        console.warn(`⚠️ ${sixtApiWarning}`);
      } else {
        sixtResponse = await response.json();
        console.log(`✅ SIXT API ${type} assigned successfully:`, sixtResponse);
      }
    } catch (sixtError) {
      sixtApiWarning = `SIXT API error: ${sixtError instanceof Error ? sixtError.message : String(sixtError)}`;
      console.warn(`⚠️ ${sixtApiWarning}`);
      // Don't throw - we already updated DB successfully
    }

    return new Response(JSON.stringify({
      booking: data,
      sixtResponse,
      sixtApiWarning
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in sixt-assign:', error);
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
