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

    const { action, bookingId, bookingData } = await req.json();

    if (action === 'create') {
      // Create a new booking via SIXT API
      console.log('Creating booking with SIXT API:', bookingData);
      const response = await fetch(`${SIXT_API_BASE}/api/booking`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bookingData),
      });

      if (!response.ok) {
        throw new Error(`SIXT API error: ${response.status} ${response.statusText}`);
      }

      const sixtBooking = await response.json();
      console.log('SIXT booking created:', sixtBooking);

      const createdBookingId = sixtBooking.id || sixtBooking.bookingId;

      // Fetch the newly created booking to get vehicle data and pricing
      let vehicleData = null;
      let basePrice = bookingData.basePrice;

      try {
        console.log('Fetching created booking details:', createdBookingId);
        const bookingResponse = await fetch(`${SIXT_API_BASE}/api/booking/${createdBookingId}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        });

        if (bookingResponse.ok) {
          const bookingDetails = await bookingResponse.json();
          const bookedCategory = bookingDetails.bookedCategory;

          if (bookedCategory) {
            console.log('Fetching vehicles for booked category:', bookedCategory);
            const vehiclesResponse = await fetch(`${SIXT_API_BASE}/api/booking/${createdBookingId}/vehicles`, {
              method: 'GET',
              headers: { 'Content-Type': 'application/json' },
            });

            if (vehiclesResponse.ok) {
              const vehiclesData = await vehiclesResponse.json();

              if (vehiclesData?.deals) {
                const deal = vehiclesData.deals.find((d: any) =>
                  d.vehicle.acrissCode === bookedCategory
                );

                if (deal) {
                  // Calculate rental days
                  const rentalDays = Math.ceil(
                    (new Date(bookingData.returnDate).getTime() - new Date(bookingData.pickupDate).getTime()) /
                    (1000 * 60 * 60 * 24)
                  ) || 1;

                  // FIXED: vehicleCost is total rental in cents, convert to daily rate
                  const vehicleCost = deal.vehicle.vehicleCost?.value;
                  const calculatedPrice = vehicleCost
                    ? (vehicleCost / 100 / rentalDays)
                    : ((deal.pricing.totalPrice?.amount || deal.pricing.displayPrice.amount || 0) / rentalDays);

                  vehicleData = {
                    id: deal.vehicle.id,
                    name: `${deal.vehicle.brand} ${deal.vehicle.model}`,
                    category: deal.vehicle.groupType,
                    price: calculatedPrice,
                    currency: deal.pricing.displayPrice.currency,
                    features: deal.vehicle.attributes?.map((attr: any) => attr.value) || [],
                    acrissCode: deal.vehicle.acrissCode,
                    image: deal.vehicle.images?.[0],
                    passengersCount: deal.vehicle.passengersCount,
                    bagsCount: deal.vehicle.bagsCount,
                    transmissionType: deal.vehicle.transmissionType,
                    fuelType: deal.vehicle.fuelType,
                    isNewCar: deal.vehicle.isNewCar,
                  };
                  basePrice = calculatedPrice;
                  console.log('Found vehicle with price (daily rate):', vehicleData.name, calculatedPrice, 'for', rentalDays, 'days');
                }
              }
            }
          }
        }
      } catch (err) {
        console.error('Error fetching vehicle data:', err);
        // Continue with booking creation even if vehicle fetch fails
      }

      // Store in our database
      const insertData: any = {
        booking_id: createdBookingId,
        customer_email: bookingData.customerEmail,
        customer_name: bookingData.customerName,
        vehicle_category: bookingData.vehicleCategory,
        pickup_location: bookingData.pickupLocation,
        pickup_date: bookingData.pickupDate,
        return_location: bookingData.returnLocation,
        return_date: bookingData.returnDate,
        base_price: basePrice,
        currency: vehicleData?.currency || bookingData.currency || 'EUR',
        status: 'pending',
        raw_booking_data: sixtBooking,
      };

      if (vehicleData) {
        insertData.selected_vehicle_data = vehicleData;
        insertData.selected_vehicle_id = vehicleData.id;
      }

      // Fetch and assign default protection
      let protectionData = null;
      try {
        console.log('Fetching protections for booking:', createdBookingId);
        const protectionsResponse = await fetch(`${SIXT_API_BASE}/api/booking/${createdBookingId}/protections`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        });

        if (protectionsResponse.ok) {
          const protectionsResult = await protectionsResponse.json();

          if (protectionsResult?.deals && protectionsResult.deals.length > 0) {
            // Select the first protection as default
            const defaultProtection = protectionsResult.deals[0];
            const protectionPrice = defaultProtection.pricing?.totalPrice?.amount ||
              defaultProtection.pricing?.displayPrice?.amount || 0;

            protectionData = {
              id: defaultProtection.coverage.id,
              name: defaultProtection.coverage.name,
              description: defaultProtection.coverage.name,
              price: protectionPrice,
              currency: defaultProtection.pricing?.displayPrice?.currency || 'EUR',
              coverage: defaultProtection.coverage.coverageDetails?.map((d: any) => d.title) || [],
              coverageDetails: defaultProtection.coverage.coverageDetails || [],
              deductible: defaultProtection.coverage.deductible?.amount || 0,
            };

            // Assign the protection via SIXT API
            console.log('Assigning default protection:', protectionData.id);
            await fetch(`${SIXT_API_BASE}/api/booking/${createdBookingId}/protections/${protectionData.id}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
            });

            insertData.selected_protection_data = protectionData;
            insertData.selected_protection_id = protectionData.id;

            // Update total price to include protection
            const rentalDays = Math.ceil(
              (new Date(bookingData.returnDate).getTime() - new Date(bookingData.pickupDate).getTime()) /
              (1000 * 60 * 60 * 24)
            );
            insertData.total_price = (basePrice || 0) + (protectionPrice * rentalDays);

            console.log('Default protection assigned:', protectionData.name);
          }
        }
      } catch (err) {
        console.error('Error assigning default protection:', err);
        // Continue with booking creation even if protection assignment fails
      }

      const { data, error } = await supabaseClient
        .from('bookings')
        .insert(insertData)
        .select()
        .single();

      if (error) {
        console.error('Database error:', error);
        throw error;
      }

      return new Response(JSON.stringify({ booking: data }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'fetch') {
      // Validate booking ID
      if (!bookingId || bookingId.trim() === '') {
        throw new Error('Booking ID is required');
      }

      let sixtBooking = null;
      let sixtError = null;

      // Fetch booking from SIXT API
      console.log('Fetching booking from SIXT API:', bookingId);
      try {
        const response = await fetch(`${SIXT_API_BASE}/api/booking/${bookingId}`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.warn(`SIXT API error: ${response.status} ${response.statusText}`, errorText);
          sixtError = { status: response.status, message: errorText };
        } else {
          const responseText = await response.text();
          if (responseText && responseText.trim() !== '') {
            sixtBooking = JSON.parse(responseText);
          }
        }
      } catch (err) {
        console.error('Network error fetching from SIXT API:', err);
        sixtError = { status: 500, message: err instanceof Error ? err.message : String(err) };
      }

      // Check if we have it in database
      const { data: existing } = await supabaseClient
        .from('bookings')
        .select()
        .eq('booking_id', bookingId)
        .maybeSingle();

      // If we have neither SIXT data nor DB data, throw error
      if (!sixtBooking && !existing) {
        if (sixtError) {
          if (sixtError.status === 404) {
            throw new Error(`Booking not found: The booking ID "${bookingId}" does not exist.`);
          } else if (sixtError.status === 422) {
            throw new Error(`Invalid booking ID: "${bookingId}".`);
          } else {
            throw new Error(`Unable to retrieve booking (${sixtError.status}): ${sixtError.message}`);
          }
        }
        throw new Error('Booking not found');
      }

      // If we have DB data but no SIXT data (or SIXT failed), use DB data
      if (!sixtBooking && existing) {
        console.log('Using existing DB record as SIXT API failed or returned 404/422');
        return new Response(JSON.stringify({
          booking: {
            ...existing.raw_booking_data, // Use stored raw data if available
            bookingId: existing.booking_id,
            customerEmail: existing.customer_email,
            customerName: existing.customer_name,
            vehicleCategory: existing.vehicle_category,
            pickupLocation: existing.pickup_location,
            pickupDate: existing.pickup_date,
            returnLocation: existing.return_location,
            returnDate: existing.return_date,
            basePrice: existing.base_price,
            currency: existing.currency,
            status: existing.status,
            vehicleData: existing.selected_vehicle_data,
            existingDbRecord: existing
          }
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // If we have SIXT data, proceed to enrich it
      console.log('SIXT booking fetched:', sixtBooking);

      // Fetch vehicle data - use bookedCategory or selectedVehicle
      let vehicleData = null;
      const vehicleId = sixtBooking.selectedVehicle?.id || sixtBooking.assignedVehicleId;
      const bookedCategory = sixtBooking.bookedCategory;

      if (vehicleId || bookedCategory) {
        console.log('Fetching vehicles for booking:', bookingId, { vehicleId, bookedCategory });
        try {
          const vehiclesResponse = await fetch(`${SIXT_API_BASE}/api/booking/${bookingId}/vehicles`, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
          });

          if (vehiclesResponse.ok) {
            const vehiclesText = await vehiclesResponse.text();
            const vehiclesData = vehiclesText ? JSON.parse(vehiclesText) : null;

            if (vehiclesData?.deals) {
              // Find the vehicle by ID or by matching bookedCategory (ACRISS code)
              const deal = vehiclesData.deals.find((d: any) =>
                d.vehicle.id === vehicleId ||
                d.vehicle.acrissCode === bookedCategory
              );

              if (deal) {
                // Calculate rental days from booking dates
                let rentalDays = 1;
                if (existing && existing.pickup_date && existing.return_date) {
                  rentalDays = Math.ceil(
                    (new Date(existing.return_date).getTime() - new Date(existing.pickup_date).getTime()) /
                    (1000 * 60 * 60 * 24)
                  ) || 1;
                } else if (sixtBooking.pickupDate && sixtBooking.returnDate) {
                  rentalDays = Math.ceil(
                    (new Date(sixtBooking.returnDate).getTime() - new Date(sixtBooking.pickupDate).getTime()) /
                    (1000 * 60 * 60 * 24)
                  ) || 1;
                }

                // Price calculation - displayPrice is ALREADY daily rate
                const vehicleCostValue = deal.vehicle.vehicleCost?.value;
                const displayPrice = deal.pricing.displayPrice?.amount || 0;
                const totalPrice = deal.pricing.totalPrice?.amount || 0;

                let finalPrice = 0;
                if (displayPrice > 0) {
                  // displayPrice is ALREADY a daily rate (suffix = "/day")
                  finalPrice = displayPrice;
                } else if (vehicleCostValue > 0) {
                  // vehicleCost is total in cents, convert to daily
                  finalPrice = vehicleCostValue / 100 / rentalDays;
                } else if (totalPrice > 0) {
                  // totalPrice is total, convert to daily
                  finalPrice = totalPrice / rentalDays;
                }

                vehicleData = {
                  id: deal.vehicle.id,
                  name: `${deal.vehicle.brand} ${deal.vehicle.model}`,
                  category: deal.vehicle.groupType,
                  price: finalPrice,
                  currency: deal.pricing.displayPrice.currency,
                  features: deal.vehicle.attributes?.map((attr: any) => attr.value) || [],
                  acrissCode: deal.vehicle.acrissCode,
                  image: deal.vehicle.images?.[0],
                  isRecommended: deal.vehicle.isRecommended,
                  passengersCount: deal.vehicle.passengersCount,
                  bagsCount: deal.vehicle.bagsCount,
                  transmissionType: deal.vehicle.transmissionType,
                  fuelType: deal.vehicle.fuelType,
                  isNewCar: deal.vehicle.isNewCar,
                  dealInfo: deal.dealInfo,
                  discountPercentage: deal.pricing.discountPercentage
                };
                console.log('Found vehicle:', vehicleData.name, 'for category:', bookedCategory, 'Daily price:', finalPrice, '(', rentalDays, 'days)');
              } else {
                console.log('Vehicle not found in available deals');
              }
            }
          } else {
            console.log('Failed to fetch vehicles:', vehiclesResponse.status);
          }
        } catch (vehicleError) {
          console.error('Error fetching vehicle data:', vehicleError);
          // Don't fail the entire request if vehicle fetch fails
        }
      }

      // Only return existing booking data, don't auto-store fetched bookings
      const bookingResponse = {
        ...sixtBooking,
        vehicleData: vehicleData,
        existingDbRecord: existing || null
      };

      return new Response(JSON.stringify({ booking: bookingResponse }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    throw new Error('Invalid action');
  } catch (error) {
    console.error('Error in sixt-booking:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';

    // Determine appropriate HTTP status code
    let statusCode = 400;
    if (errorMessage.includes('not found') || errorMessage.includes('does not exist')) {
      statusCode = 404;
    } else if (errorMessage.includes('temporarily unavailable') || errorMessage.includes('service')) {
      statusCode = 503;
    } else if (errorMessage.includes('Invalid') || errorMessage.includes('required')) {
      statusCode = 400;
    }

    return new Response(
      JSON.stringify({
        error: errorMessage,
        bookingId: req.method === 'POST' ? (await req.clone().json()).bookingId : undefined
      }),
      {
        status: statusCode,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
