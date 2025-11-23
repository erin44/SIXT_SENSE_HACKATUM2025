import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { location } = await req.json();

    if (!location) {
      throw new Error('Location is required');
    }

    let lat: number;
    let lng: number;

    // Handle both string location names and lat/lng objects
    if (typeof location === 'string') {
      // Geocode the location string to get coordinates
      console.log('Geocoding location string:', location);

      const tryGeocode = async (searchTerm: string) => {
        const geocodeUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(searchTerm)}&count=1&language=en&format=json`;
        const response = await fetch(geocodeUrl);
        const data = await response.json();
        return data.results && data.results.length > 0 ? data.results[0] : null;
      };

      let geocodeResult = await tryGeocode(location);

      // If that fails, try removing common keywords
      if (!geocodeResult) {
        const cleanedLocation = location
          .replace(/\b(Airport|International|Station|Central|Hauptbahnhof|Flughafen)\b/gi, '')
          .trim();

        if (cleanedLocation !== location) {
          console.log('Trying cleaned location:', cleanedLocation);
          geocodeResult = await tryGeocode(cleanedLocation);
        }
      }

      // If still no result, try just the first word
      if (!geocodeResult) {
        const firstWord = location.split(/\s+/)[0];
        if (firstWord.length > 2) {
          console.log('Trying first word:', firstWord);
          geocodeResult = await tryGeocode(firstWord);
        }
      }

      if (!geocodeResult) {
        throw new Error(`Could not find coordinates for location: ${location}`);
      }

      lat = geocodeResult.latitude;
      lng = geocodeResult.longitude;
      console.log(`Geocoded "${location}" to ${lat}, ${lng}`);
    } else if (location.lat && location.lng) {
      // Direct lat/lng object
      lat = location.lat;
      lng = location.lng;
      console.log(`Using provided coordinates: ${lat}, ${lng}`);
    } else {
      throw new Error('Location must be a string (location name) or object with lat and lng properties');
    }

    const radius = 5000; // 5km radius search
    console.log(`Fetching POIs near ${lat}, ${lng} within ${radius}m`);

    // Build Overpass API query for restaurants and gas stations
    const overpassQuery = `
      [out:json][timeout:25];
      (
        node["amenity"="restaurant"](around:${radius},${lat},${lng});
        node["amenity"="cafe"](around:${radius},${lat},${lng});
        node["amenity"="fast_food"](around:${radius},${lat},${lng});
        node["amenity"="fuel"](around:${radius},${lat},${lng});
      );
      out body;
    `;

    const overpassUrl = 'https://overpass-api.de/api/interpreter';
    const response = await fetch(overpassUrl, {
      method: 'POST',
      body: `data=${encodeURIComponent(overpassQuery)}`,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    if (!response.ok) {
      throw new Error(`Overpass API error: ${response.status}`);
    }

    const data = await response.json();
    
    console.log(`Overpass returned ${data.elements?.length || 0} POIs`);

    const restaurants: any[] = [];
    const gasStations: any[] = [];

    data.elements?.forEach((element: any) => {
      const poi = {
        name: element.tags?.name || element.tags?.brand || 'Unnamed',
        address: formatAddress(element.tags),
        coordinates: [element.lon, element.lat],
        type: element.tags.amenity,
      };

      if (['restaurant', 'cafe', 'fast_food'].includes(element.tags.amenity)) {
        restaurants.push({ ...poi, type: 'restaurant' });
      } else if (element.tags.amenity === 'fuel') {
        gasStations.push({ ...poi, type: 'gas_station' });
      }
    });

    console.log(`Processed: ${restaurants.length} restaurants, ${gasStations.length} gas stations`);

    // Return all results
    const pois = {
      restaurants,
      gasStations,
    };

    return new Response(
      JSON.stringify(pois),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error in get-pois:', error);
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

function formatAddress(tags: any): string {
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:city'],
    tags['addr:postcode'],
    tags['addr:country'],
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(', ') : 'Address not available';
}
