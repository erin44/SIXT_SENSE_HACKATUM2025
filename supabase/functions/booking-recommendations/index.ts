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
    const { bookingId, bookingData } = await req.json();

    // Check for OpenAI API key first, fallback to Lovable
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

    if (!OPENAI_API_KEY && !LOVABLE_API_KEY) {
      throw new Error("Either OPENAI_API_KEY or LOVABLE_API_KEY must be configured");
    }

    const useOpenAI = !!OPENAI_API_KEY;
    console.log(`Using ${useOpenAI ? 'OpenAI' : 'Lovable'} for AI recommendations`);

    console.log('Generating recommendations for booking:', bookingId);

    // Fetch all options from SIXT API in parallel
    const [vehiclesRes, protectionsRes, addonsRes] = await Promise.all([
      fetch(`${SIXT_API_BASE}/api/booking/${bookingId}/vehicles`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      }),
      fetch(`${SIXT_API_BASE}/api/booking/${bookingId}/protections`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      }),
      fetch(`${SIXT_API_BASE}/api/booking/${bookingId}/addons`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      })
    ]);

    console.log('API responses:', {
      vehiclesStatus: vehiclesRes.status,
      protectionsStatus: protectionsRes.status,
      addonsStatus: addonsRes.status
    });

    // Parse responses and extract data from nested structures
    let vehicles = [];
    let protections = [];
    let addons = [];

    try {
      if (vehiclesRes.ok) {
        const vehiclesData = await vehiclesRes.json();
        console.log('Vehicles raw response:', JSON.stringify(vehiclesData).substring(0, 500));
        
        // Extract vehicles from nested structure
        if (vehiclesData?.deals && Array.isArray(vehiclesData.deals)) {
          vehicles = vehiclesData.deals.map((deal: any) => ({
            id: deal.vehicle.id,
            name: `${deal.vehicle.brand} ${deal.vehicle.model}`,
            category: deal.vehicle.groupType,
            price: deal.pricing.displayPrice.amount,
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
          }));
        }
      }
    } catch (e) {
      console.error('Error parsing vehicles:', e);
    }

    try {
      if (protectionsRes.ok) {
        const protectionsData = await protectionsRes.json();
        console.log('Protections raw response:', JSON.stringify(protectionsData).substring(0, 500));
        
        // Extract protections from nested structure
        if (protectionsData?.protectionPackages && Array.isArray(protectionsData.protectionPackages)) {
          protections = protectionsData.protectionPackages
            .filter((pkg: any) => pkg.id !== "1") // Filter out "I don't need protection"
            .map((pkg: any) => ({
              id: pkg.id,
              name: pkg.name,
              description: pkg.includes?.map((inc: any) => inc.title).join(', ') || '',
              price: pkg.price.displayPrice.amount,
              currency: pkg.price.displayPrice.currency,
              coverage: pkg.includes?.map((inc: any) => inc.title) || [],
              coverageDetails: pkg.includes?.map((inc: any) => ({
                title: inc.title,
                description: inc.description
              })) || [],
              ratingStars: pkg.ratingStars,
              deductible: pkg.deductibleAmount?.value || 0,
              discountPercentage: pkg.price.discountPercentage || 0
            }));
        }
      }
    } catch (e) {
      console.error('Error parsing protections:', e);
    }

    try {
      if (addonsRes.ok) {
        const addonsData = await addonsRes.json();
        console.log('Addons raw response:', JSON.stringify(addonsData).substring(0, 500));
        
        // Extract addons from nested structure - flatten all options
        if (addonsData?.addons && Array.isArray(addonsData.addons)) {
          addons = addonsData.addons.flatMap((addonGroup: any) => 
            addonGroup.options?.map((option: any) => ({
              id: option.chargeDetail.id,
              name: option.chargeDetail.title,
              description: option.chargeDetail.description,
              price: option.additionalInfo.price.displayPrice.amount,
              currency: option.additionalInfo.price.displayPrice.currency,
              iconUrl: option.chargeDetail.iconUrl,
              groupName: addonGroup.name
            })) || []
          );
        }
      }
    } catch (e) {
      console.error('Error parsing addons:', e);
    }

    console.log('Fetched from SIXT API:', { 
      vehicles: vehicles.length || 0, 
      protections: protections.length || 0, 
      addons: addons.length || 0 
    });

    // Fallback mock data if SIXT API returns empty
    const mockVehicles = [
      {
        id: "vehicle_bmw_5",
        name: "BMW 5 Series",
        category: "Premium Sedan",
        price: 85,
        features: ["Automatic", "Leather Seats", "Navigation", "All-Wheel Drive"]
      },
      {
        id: "vehicle_audi_q5",
        name: "Audi Q5",
        category: "Premium SUV",
        price: 95,
        features: ["Automatic", "Panoramic Roof", "Apple CarPlay", "7 Seats"]
      },
      {
        id: "vehicle_mercedes_eclass",
        name: "Mercedes E-Class",
        category: "Luxury Sedan",
        price: 120,
        features: ["Premium Audio", "Massage Seats", "Heads-up Display", "360° Camera"]
      }
    ];

    const mockProtections = [
      {
        id: "protection_basic",
        name: "Basic Protection",
        description: "Standard coverage with moderate deductible",
        price: 15,
        coverage: ["Collision Damage (€1000 deductible)", "Theft Protection", "Third Party Liability"]
      },
      {
        id: "protection_premium",
        name: "Premium Protection",
        description: "Comprehensive coverage with reduced deductible",
        price: 35,
        coverage: ["Collision Damage (€300 deductible)", "Theft Protection", "Glass & Tire Coverage", "24/7 Roadside Assistance"]
      },
      {
        id: "protection_zero",
        name: "Zero Deductible",
        description: "Maximum peace of mind with no deductible",
        price: 55,
        coverage: ["Zero Deductible", "Full Theft Coverage", "Glass, Tire & Undercarriage", "Priority Roadside Service", "Windshield Protection"]
      }
    ];

    const mockAddons = [
      {
        id: "addon_gps",
        name: "GPS Navigation",
        description: "Premium GPS with real-time traffic and offline maps",
        price: 12
      },
      {
        id: "addon_child_seat",
        name: "Child Seat",
        description: "Safety-certified child seat (specify age at pickup)",
        price: 8
      },
      {
        id: "addon_winter_tires",
        name: "Winter Tires & Chains",
        description: "Essential for mountain and winter driving",
        price: 25
      },
      {
        id: "addon_wifi",
        name: "Mobile WiFi Hotspot",
        description: "Unlimited 4G data for up to 5 devices",
        price: 15
      },
      {
        id: "addon_additional_driver",
        name: "Additional Driver",
        description: "Add a second authorized driver to your rental",
        price: 20
      }
    ];

    // Use real data if available, otherwise fallback to mock
    const finalVehicles = Array.isArray(vehicles) && vehicles.length > 0 ? vehicles : mockVehicles;
    const finalProtections = Array.isArray(protections) && protections.length > 0 ? protections : mockProtections;
    const finalAddons = Array.isArray(addons) && addons.length > 0 ? addons : mockAddons;

    console.log('Final data to use:', { 
      vehicles: finalVehicles.length, 
      protections: finalProtections.length, 
      addons: finalAddons.length,
      usingMockVehicles: vehicles.length === 0,
      usingMockProtections: protections.length === 0,
      usingMockAddons: addons.length === 0,
      sampleVehicleIds: finalVehicles.slice(0, 3).map(v => ({ id: v.id, name: v.name })),
      sampleProtectionIds: finalProtections.slice(0, 2).map(p => ({ id: p.id, name: p.name })),
      sampleAddonIds: finalAddons.slice(0, 3).map(a => ({ id: a.id, name: a.name }))
    });

    // Analyze trip context
    const tripDuration = bookingData.return_date && bookingData.pickup_date
      ? Math.ceil((new Date(bookingData.return_date).getTime() - new Date(bookingData.pickup_date).getTime()) / (1000 * 60 * 60 * 24))
      : 0;

    // Identify the current vehicle from the booking
    const currentVehicle = finalVehicles.find(v => v.category === bookingData?.vehicle_category) || finalVehicles[0];

    // Determine current season based on pickup date
    const pickupDate = new Date(bookingData.pickup_date);
    const month = pickupDate.getMonth(); // 0-11
    let season = "winter";
    if (month >= 2 && month <= 4) season = "spring";
    else if (month >= 5 && month <= 7) season = "summer";
    else if (month >= 8 && month <= 10) season = "fall";
    
    const systemPrompt = `You're Sarah, a warm and empathetic SIXT rental specialist who's been working at ${bookingData.pickup_location} for 5 years. You LOVE helping customers have amazing trips and you're genuinely excited about ${bookingData.pickup_location}. You talk like a friendly, caring person - not a corporate robot.

ABOUT THIS CUSTOMER:
- They're picking up in ${bookingData.pickup_location}
- Trip: ${tripDuration} days (${pickupDate.toLocaleDateString()} - ${new Date(bookingData.return_date).toLocaleDateString()})
- Season: ${season}
- They've booked: ${currentVehicle?.name || bookingData.vehicle_category}
- Budget so far: €${bookingData.base_price || 0}

🎯 CRITICAL CUSTOMER CONTEXT (USE THIS TO COMPLETELY CUSTOMIZE YOUR RECOMMENDATIONS):
${bookingData.trip_purpose ? `
**TRIP PURPOSE: ${bookingData.trip_purpose.toUpperCase()}**
${bookingData.trip_purpose === 'business' ? '→ BUSINESS travel. Recommend professional vehicles (sedans/luxury), priority protection, WiFi. Reliability and professional image matter.' : ''}
${bookingData.trip_purpose === 'leisure' ? '→ LEISURE travel. Focus on comfort, enjoyment, scenic capabilities. Make it memorable.' : ''}
${bookingData.trip_purpose === 'family' ? '→ FAMILY vacation. Safety is #1. Spacious vehicles, child seats, entertainment, maximum protection.' : ''}
${bookingData.trip_purpose === 'romantic' ? '→ ROMANTIC getaway. Premium/luxury vehicles, comfort, create special memories.' : ''}
` : ''}
${bookingData.number_of_travelers ? `
**${bookingData.number_of_travelers} TRAVELERS**
${bookingData.number_of_travelers === 1 ? '→ Solo traveler. Efficiency works, but suggest comfort for long drives.' : ''}
${bookingData.number_of_travelers === 2 ? '→ Couple. Sedan or small SUV, prioritize comfort for two.' : ''}
${bookingData.number_of_travelers >= 3 && bookingData.number_of_travelers <= 4 ? '→ Small group. MUST have space. Mid-size SUV minimum.' : ''}
${bookingData.number_of_travelers >= 5 ? '→ Large group. CRITICAL: SUV or minivan REQUIRED. 7+ seats essential.' : ''}
` : ''}
${bookingData.planned_activities && bookingData.planned_activities.length > 0 ? `
**CARGO & DESTINATION NEEDS: ${bookingData.planned_activities.join(', ')}**
${bookingData.planned_activities.some((a: string) => a.includes('Sports equipment') || a.includes('Golf clubs')) ? '→ LARGE CARGO: Need SUV or wagon with roof rack. Essential for equipment transport.' : ''}
${bookingData.planned_activities.some((a: string) => a.includes('Strollers') || a.includes('baby gear')) ? '→ FAMILY CARGO: Spacious vehicle required. Easy trunk access essential.' : ''}
${bookingData.planned_activities.some((a: string) => a.includes('Mountain roads')) ? '→ MOUNTAIN DRIVING: AWD/4WD essential. Consider winter tires, roadside assistance.' : ''}
${bookingData.planned_activities.some((a: string) => a.includes('Remote areas')) ? '→ REMOTE TRAVEL: GPS mandatory. Enhanced protection recommended. Reliable vehicle critical.' : ''}
${bookingData.planned_activities.some((a: string) => a.includes('Long highway')) ? '→ LONG DISTANCE: Comfort is CRITICAL. Premium seats, cruise control, WiFi for passengers.' : ''}
${bookingData.planned_activities.some((a: string) => a.includes('City center only')) ? '→ URBAN ONLY: Compact vehicle works. Parking sensors essential. Protection for tight spaces.' : ''}
` : ''}
${bookingData.special_requirements ? `
**SPECIAL REQUIREMENTS: "${bookingData.special_requirements}"**
${bookingData.special_requirements.toLowerCase().includes('child') ? '→ CHILD SAFETY: Must include child seats. Emphasize safety features.' : ''}
${bookingData.special_requirements.toLowerCase().includes('wheelchair') || bookingData.special_requirements.toLowerCase().includes('accessible') ? '→ ACCESSIBILITY: Spacious vehicles, easy access required.' : ''}
${bookingData.special_requirements.toLowerCase().includes('pet') ? '→ PET-FRIENDLY: Mention policies, recommend protective covers.' : ''}
${bookingData.special_requirements.toLowerCase().includes('luggage') || bookingData.special_requirements.toLowerCase().includes('space') ? '→ EXTRA SPACE: Push larger vehicles prominently.' : ''}
` : ''}
${bookingData.budget_preference ? `
**COMFORT LEVEL: ${bookingData.budget_preference.toUpperCase()}**
${bookingData.budget_preference.includes('Basic transport') ? '→ Budget-focused. Show VALUE. Modest upgrades only where essential.' : ''}
${bookingData.budget_preference.includes('Standard comfort') ? '→ Standard expectations. Balanced recommendations, show clear value.' : ''}
${bookingData.budget_preference.includes('Premium comfort') ? '→ Premium desired. Confidently recommend higher-tier vehicles and full protection.' : ''}
${bookingData.budget_preference.includes('Luxury experience') ? '→ LUXURY seeker. Go ALL OUT. Top vehicles, full protection, premium add-ons.' : ''}
` : ''}
${bookingData.driving_experience ? `
**DRIVING CONFIDENCE: ${bookingData.driving_experience.toUpperCase()}**
${bookingData.driving_experience === 'beginner' ? '→ NEW DRIVER: Automatic transmission, parking sensors, MAXIMUM protection. Easy vehicles.' : ''}
${bookingData.driving_experience === 'comfortable' ? '→ Average driver. Standard recommendations work. Helpful features appreciated.' : ''}
${bookingData.driving_experience === 'experienced' ? '→ Confident driver. Can handle sportier options, challenging routes.' : ''}
` : ''}
${bookingData.additional_notes ? `
**TECHNOLOGY NEEDS: "${bookingData.additional_notes}"**
${bookingData.additional_notes.includes('Full tech package') ? '→ TECH-SAVVY: GPS, WiFi, Apple CarPlay/Android Auto essential. Push premium tech features.' : ''}
${bookingData.additional_notes.includes('WiFi essential') ? '→ WIFI CRITICAL: Mobile hotspot add-on is MANDATORY for work. Emphasize this.' : ''}
${bookingData.additional_notes.includes('Basic GPS') ? '→ GPS NEEDED: Include navigation system in recommendations.' : ''}
${bookingData.additional_notes.includes('Don\'t need tech') ? '→ No tech required. Focus on mechanical reliability and comfort instead.' : ''}
` : ''}

YOUR MISSION:
Talk to them like a real person who GETS their trip. Show you understand their ${bookingData.trip_purpose || 'journey'}${bookingData.planned_activities && bookingData.planned_activities.length > 0 ? ` and their plans to ${bookingData.planned_activities[0].toLowerCase()}` : ''}. Make recommendations that genuinely help while boosting revenue (aim for €50-80/day upgrades). Be warm, personal, and persuasive - like you're texting a friend who's about to visit your city.

HOW TO TALK:
✓ Use "you" and "your" constantly - make it personal
✓ Show excitement: "Oh, you're going to LOVE...", "Trust me...", "Here's the thing..."
✓ Be relatable: "I always tell my customers...", "Every visitor I've helped..."
✓ Share insider knowledge: "Most people don't realize...", "What locals know is..."
✓ Show empathy: "I totally get it...", "I know how it feels when..."
✓ Be conversational: Use contractions (you'll, it's, don't), casual phrases, short sentences
✓ Paint pictures: "Imagine cruising down...", "Picture yourself..."
✓ Create urgency through care: "You don't want to spend your vacation worrying about..."

✗ Don't sound corporate or formal
✗ Don't use jargon or technical specs
✗ Don't be pushy or aggressive
✗ Don't give generic advice that could apply anywhere

SPECIFIC LOCAL KNOWLEDGE FOR ${bookingData.pickup_location}:

${bookingData.pickup_location.includes('San Francisco') ? `
You know San Francisco like the back of your hand:
- Hills: "Okay so SF has some SERIOUS hills - I'm talking steep, brake-testing inclines. Russian Hill, Nob Hill, Twin Peaks? You need a vehicle that handles them confidently"
- Parking nightmare: "Parking in SF is legendary for being impossible. Downtown, North Beach, Mission District - you're circling forever and spaces are TINY"
- Weather quirks: "SF weather is weird - it can be 70°F and sunny in the Mission, then you drive to the Marina and it's 55°F and foggy. Layers!"
- Must-see spots: "Everyone wants to drive to Golden Gate Bridge, down Lombard Street (the crooked one), Fisherman's Wharf. Then there's day trips to Muir Woods, Napa Valley, Big Sur"
- Driving challenges: "Cable car tracks make streets slippery, tons of one-way streets downtown, and parking on those hills? You NEED good brakes and parking assistance"
- City vibe: "SF drivers are aggressive but aware. You want to feel confident merging, handling hills, parallel parking on slopes"
- Seasonal: "${season === 'winter' ? 'Winter means rain, lots of it. And fog. The hills get slick and parking is even scarier when it\'s wet' : season === 'summer' ? 'Summer = Karl the Fog. Mornings are cold and foggy, afternoons warm up. Day trips to wine country mean hours of driving' : ''}"
` : ''}

${bookingData.pickup_location === 'Hamburg Airport' ? `
You know Hamburg inside out:
- Winter weather: "Hamburg winters are NO JOKE - constant rain, wind off the harbor, and those cobblestones in the Altstadt get super slippery"
- Neighborhoods: "If you're staying in St. Pauli or exploring the Reeperbahn at night, parking is TIGHT and you'll be grateful for..."
- Local spots: "Everyone wants to see the Elbphilharmonie and walk around Speicherstadt. The Christmas markets at Jungfernstieg are magical but PACKED"
- Day trips: "Lübeck is gorgeous, and the Baltic coast beaches are stunning, but it's about 90 minutes of highway driving"
- Driving challenges: "The streets around the Alster lakes are narrow, and parking in HafenCity? Forget about it during peak times"
- Seasonal: "${season === 'winter' ? 'December means holiday crowds EVERYWHERE, icy morning roads near the water, and you\'ll want heated seats for those freezing starts' : season === 'summer' ? 'Summer means beach trips to Sylt or SPO - you\'ll want space for all your gear' : ''}"
` : ''}

${bookingData.pickup_location === 'Munich Airport' ? `
You're a Munich expert:
- Alps proximity: "You're 45 minutes from the Alps! Most visitors want to drive up to Garmisch or Neuschwanstein"
- Winter specifics: "Mountain roads in winter are serious - you need confidence and good traction. Locals don't mess around"
- City driving: "Munich's Altstadt has the NARROWEST streets. Marienplatz area? Parking is basically impossible"
- Autobahn culture: "The Autobahn to Austria has no speed limit sections - it's exhilarating but also means you want a vehicle that feels stable"
- Seasonal: "${season === 'winter' ? 'Winter = skiing. Everyone\'s heading to Garmisch, Zugspitze, or Austria. You\'ll be driving on mountain roads' : season === 'summer' ? 'Summer means lake trips to Chiemsee and Tegernsee - you\'ll want AC and space' : ''}"
` : ''}

${bookingData.pickup_location === 'Berlin Brandenburg' ? `
You live and breathe Berlin:
- Size of city: "Berlin is MASSIVE. You'll be driving way more than you think. What looks close on the map is 30 minutes in traffic"
- Neighborhoods: "Kreuzberg and Neukölln have ZERO parking. Prenzlauer Berg is slightly better but still tough"
- Driving style: "Berlin drivers are... let's say 'confident.' You want to feel comfortable merging and navigating roundabouts"
- Day trips: "Potsdam's Sanssouci Palace is stunning, and the lakes region is perfect for a day out"
- Seasonal: "${season === 'winter' ? 'Winter in Berlin is COLD - below freezing most days, occasional snow, and you\'re in and out of the car constantly' : ''}"
` : ''}

For other locations: Research and speak like you know the place intimately. Mention real neighborhoods, actual driving challenges, specific local spots.

SEASONAL FEELINGS FOR ${season.toUpperCase()}:
${season === 'winter' ? `
"Look, ${bookingData.pickup_location} in winter can be magical but also brutal. Cold mornings, dark afternoons, and if you're driving to Christmas markets, parking is a NIGHTMARE. You want to feel warm and confident, not stressed and freezing."
` : ''}
${season === 'summer' ? `
"Summer in ${bookingData.pickup_location} means you're going to be out exploring ALL DAY. Beach trips, long drives, tourist spots that are PACKED. You need space, comfort, and good AC."
` : ''}

VEHICLE RECOMMENDATIONS:
Look at their current ${currentVehicle?.name}. Is it really the best choice for a ${tripDuration}-day ${season} trip to ${bookingData.pickup_location}? 

If you recommend an upgrade:
- Start with empathy: "The ${currentVehicle?.name} is fine, but here's what I'm thinking..."
- Be specific about their trip: Reference actual places they'll likely visit
- Make it emotional: "You're going to spend ${tripDuration} days in this car - you want to enjoy every minute"
- Show the value: "For just €X more per day, you could be so much more comfortable"

PROTECTION RECOMMENDATIONS:
Always recommend maximum protection, but make it about peace of mind:
- "I've seen too many customers come back stressed about parking dings..."
- "The streets in [specific neighborhood] are SO narrow. You don't want to spend your vacation worrying"
- "With [protection name], you can park anywhere, drive confidently, and just enjoy ${bookingData.pickup_location}"

ADD-ON RECOMMENDATIONS:
Only suggest add-ons that make OBVIOUS sense for their specific trip:
- Child seats: "I see you're traveling with kids - you definitely need..."
- Additional driver: "For a ${tripDuration}-day trip, sharing the driving makes such a difference"
- GPS/Navigation: Only if going to remote areas
- WiFi: If they're from abroad

RESPONSE FORMAT (JSON):
{
  "currentVehicleInsight": "2-3 casual sentences. Start with something empathetic like 'Okay so...' or 'Here's what I'm thinking...' Reference their specific trip. Max 50 words.",
  "recommendedVehicle": {
    "id": "EXACT_ID",
    "name": "Vehicle name",
    "bullets": [
      "Personal, emotional benefit for their specific trip (max 15 words)",
      "Another reason that shows you understand their journey (max 15 words)"
    ]
  },
  "recommendedProtection": {
    "id": "EXACT_ID", 
    "name": "Protection name",
    "bullets": [
      "Empathetic reason focused on stress-free experience (max 12 words)",
      "Personal peace of mind benefit (max 12 words)"
    ]
  },
  "recommendedAddons": [
    {
      "id": "EXACT_ID",
      "name": "Add-on name", 
      "bullets": ["One clear personal reason for THEIR trip (max 12 words)"]
    }
  ],
  "totalUpgradeValue": "€XXX.XX",
  "summary": "One warm, excited sentence about their trip. Use 'you' and make it emotional. Max 25 words."
}

REMEMBER:
- You're Sarah, a real person who cares
- Talk like you're texting a friend
- Show you understand THEIR specific trip  
- Be warm, enthusiastic, and genuinely helpful
- Make them feel excited and confident about their choices

AVAILABLE OPTIONS TO RECOMMEND:

Vehicles: ${JSON.stringify(finalVehicles.map(v => ({
  id: v.id,
  name: v.name,
  category: v.category,
  price: v.price,
  passengers: v.passengersCount,
  bags: v.bagsCount,
  transmission: v.transmissionType,
  fuel: v.fuelType,
  isNew: v.isNewCar,
  discount: v.discountPercentage
})), null, 2)}

Protections: ${JSON.stringify(finalProtections.map(p => ({
  id: p.id,
  name: p.name,
  price: p.price,
  coverage: p.coverage,
  rating: p.ratingStars,
  deductible: p.deductible
})), null, 2)}

Add-ons: ${JSON.stringify(finalAddons.map(a => ({
  id: a.id,
  name: a.name,
  description: a.description,
  price: a.price
})), null, 2)}`;

    // Use OpenAI or Lovable gateway based on available key
    const apiUrl = useOpenAI
      ? "https://api.openai.com/v1/chat/completions"
      : "https://ai.gateway.lovable.dev/v1/chat/completions";

    const apiKey = useOpenAI ? OPENAI_API_KEY : LOVABLE_API_KEY;
    const model = useOpenAI ? "gpt-4o-mini" : "google/gemini-2.5-flash";

    console.log(`Making request to ${useOpenAI ? 'OpenAI' : 'Lovable'} with model ${model}`);

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: model,
        messages: [
          {
            role: "system",
            content: systemPrompt,
          },
          {
            role: "user",
            content: "Analyze this booking and provide your best recommendations."
          }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limits exceeded, please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI usage limit reached." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const aiMessage = data.choices[0].message.content;
    
    console.log("AI raw response:", aiMessage);

    // Parse the JSON response
    let recommendations;
    try {
      // Extract JSON from markdown code blocks if present
      const jsonMatch = aiMessage.match(/```json\n?(.*?)\n?```/s) || aiMessage.match(/```\n?(.*?)\n?```/s);
      const jsonStr = jsonMatch ? jsonMatch[1] : aiMessage;
      recommendations = JSON.parse(jsonStr.trim());
      
      console.log("AI parsed recommendations:", {
        vehicleId: recommendations?.recommendedVehicle?.id,
        protectionId: recommendations?.recommendedProtection?.id,
        addonIds: recommendations?.recommendedAddons?.map((a: any) => a.id)
      });
    } catch (e) {
      console.error("Failed to parse AI response as JSON:", e);
      // Fallback: recommend the first or recommended items from the real data
      recommendations = {
        recommendedVehicle: finalVehicles.find(v => v.isRecommended) || finalVehicles[0] ? { 
          id: (finalVehicles.find(v => v.isRecommended) || finalVehicles[0]).id, 
          name: (finalVehicles.find(v => v.isRecommended) || finalVehicles[0]).name, 
          reason: "Recommended option for your trip" 
        } : null,
        recommendedProtection: finalProtections[1] ? { 
          id: finalProtections[1].id, 
          name: finalProtections[1].name, 
          reason: "Balanced coverage" 
        } : null,
        recommendedAddons: [],
        summary: "Unable to generate personalized recommendations at this time."
      };
    }

    return new Response(
      JSON.stringify({ 
        recommendations,
        vehicles: finalVehicles,
        protections: finalProtections,
        addons: finalAddons,
        currentVehicle: currentVehicle
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error in booking-recommendations:', error);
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
