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
    const { bookingId } = await req.json();

    if (!bookingId) {
      throw new Error('bookingId is required');
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    console.log(`Fetching vehicles for booking ${bookingId}`);
    
    // Fetch vehicles from SIXT API
    const response = await fetch(`${SIXT_API_BASE}/api/booking/${bookingId}/vehicles`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`SIXT API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    console.log(`Vehicles fetched, processing luxury upgrades...`);

    // Identify luxury vehicles (Premium, Luxury, Executive categories)
    const luxuryCategories = ['LUXURY', 'PREMIUM', 'EXECUTIVE', 'SPORT'];
    const luxuryVehicles = data.deals?.filter((deal: any) => 
      luxuryCategories.some(cat => 
        deal.vehicle.groupType?.toUpperCase().includes(cat) ||
        deal.vehicle.brand?.toUpperCase().includes('MERCEDES') ||
        deal.vehicle.brand?.toUpperCase().includes('BMW') ||
        deal.vehicle.brand?.toUpperCase().includes('AUDI') ||
        deal.vehicle.brand?.toUpperCase().includes('PORSCHE')
      )
    ) || [];

    console.log(`Found ${luxuryVehicles.length} luxury vehicles to enhance`);

    // If no luxury vehicles found, create sample fixtures
    const vehiclesToEnhance = luxuryVehicles.length > 0 ? luxuryVehicles.slice(0, 3) : [
      {
        vehicle: {
          id: 'LUXURY_MERCEDES_S_CLASS',
          brand: 'Mercedes-Benz',
          model: 'S-Class',
          groupType: 'LUXURY',
          transmission: 'Automatic',
          fuelType: 'Hybrid',
          seats: 5,
          doors: 4,
          airConditioning: true,
          images: []
        },
        price: { amount: 299, currency: 'EUR' },
        isFixture: true
      },
      {
        vehicle: {
          id: 'LUXURY_BMW_7_SERIES',
          brand: 'BMW',
          model: '7 Series',
          groupType: 'LUXURY',
          transmission: 'Automatic',
          fuelType: 'Diesel',
          seats: 5,
          doors: 4,
          airConditioning: true,
          images: []
        },
        price: { amount: 279, currency: 'EUR' },
        isFixture: true
      },
      {
        vehicle: {
          id: 'LUXURY_AUDI_A8',
          brand: 'Audi',
          model: 'A8',
          groupType: 'LUXURY',
          transmission: 'Automatic',
          fuelType: 'Hybrid',
          seats: 5,
          doors: 4,
          airConditioning: true,
          images: []
        },
        price: { amount: 269, currency: 'EUR' },
        isFixture: true
      }
    ];

    console.log(`Enhancing ${vehiclesToEnhance.length} vehicles with AI-generated images`);

    // Generate AI images for luxury vehicles
    const enhancedVehicles = await Promise.all(
      vehiclesToEnhance.map(async (deal: any) => {
        try {
          const vehicleName = `${deal.vehicle.brand} ${deal.vehicle.model}`;
          const prompt = `A professional, high-quality studio photograph of a ${vehicleName} luxury car. The car should be positioned at a 3/4 front angle on a clean white studio background with professional lighting. Ultra high resolution, automotive photography, sharp details, elegant and premium appearance. The car should look sleek, modern, and luxurious.`;

          console.log(`Generating image for: ${vehicleName}`);

          const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-2.5-flash-image-preview",
              messages: [
                {
                  role: "user",
                  content: prompt
                }
              ],
              modalities: ["image", "text"]
            }),
          });

          if (!aiResponse.ok) {
            console.error(`Failed to generate image for ${vehicleName}: ${aiResponse.status}`);
            return deal; // Return original if generation fails
          }

          const aiData = await aiResponse.json();
          const generatedImageUrl = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;

          if (generatedImageUrl) {
            console.log(`Successfully generated image for ${vehicleName}`);
            return {
              ...deal,
              vehicle: {
                ...deal.vehicle,
                images: [generatedImageUrl, ...(deal.vehicle.images || [])],
                aiGenerated: true,
                enhancedImagery: true
              }
            };
          }

          return deal;
        } catch (error) {
          console.error(`Error generating image for vehicle:`, error);
          return deal; // Return original on error
        }
      })
    );

    // Merge enhanced vehicles back into the original data
    const existingDeals = data.deals || [];
    const fixtureVehicles = enhancedVehicles.filter((v: any) => v.isFixture);
    const enhancedExistingVehicles = existingDeals.map((deal: any) => {
      const enhanced = enhancedVehicles.find((ev: any) => ev.vehicle.id === deal.vehicle.id);
      return enhanced || deal;
    });

    const enhancedData = {
      ...data,
      deals: [...enhancedExistingVehicles, ...fixtureVehicles],
      luxuryEnhanced: true,
      enhancedCount: enhancedVehicles.filter((v: any) => v.vehicle.aiGenerated).length,
      fixtureCount: fixtureVehicles.length
    };

    console.log(`Enhanced ${enhancedData.enhancedCount} luxury vehicles with AI-generated images`);

    return new Response(JSON.stringify(enhancedData), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in enrich-luxury-vehicles:', error);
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
