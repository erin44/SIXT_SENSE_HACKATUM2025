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
    const { location, startDate, endDate } = await req.json();
    
    if (!location) {
      throw new Error('Location is required');
    }

    console.log('Fetching weather for location:', location, 'dates:', startDate, endDate);

    // Helper function to try geocoding with fallback strategies
    const tryGeocode = async (searchTerm: string) => {
      const geocodeUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(searchTerm)}&count=1&language=en&format=json`;
      const response = await fetch(geocodeUrl);
      const data = await response.json();
      return data.results && data.results.length > 0 ? data.results[0] : null;
    };

    // Try original location first
    let geocodeResult = await tryGeocode(location);

    // If that fails, try removing common airport/station keywords
    if (!geocodeResult) {
      const cleanedLocation = location
        .replace(/\b(Airport|International|Station|Central|Hauptbahnhof|Flughafen)\b/gi, '')
        .trim();
      
      if (cleanedLocation !== location) {
        console.log('Trying cleaned location:', cleanedLocation);
        geocodeResult = await tryGeocode(cleanedLocation);
      }
    }

    // If still no result, try just the first word (often the city name)
    if (!geocodeResult) {
      const firstWord = location.split(/\s+/)[0];
      if (firstWord.length > 2) {
        console.log('Trying first word:', firstWord);
        geocodeResult = await tryGeocode(firstWord);
      }
    }

    if (!geocodeResult) {
      throw new Error('Location not found');
    }

    const { latitude, longitude } = geocodeResult;
    console.log('Coordinates:', latitude, longitude);

    // Fetch weather data from Open-Meteo (includes current + 7-day forecast)
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto`;
    const weatherResponse = await fetch(weatherUrl);
    const weatherData = await weatherResponse.json();

    const result = {
      current: {
        temperature: weatherData.current.temperature_2m,
        weatherCode: weatherData.current.weather_code,
        windSpeed: weatherData.current.wind_speed_10m,
        humidity: weatherData.current.relative_humidity_2m,
      },
      daily: weatherData.daily.time.map((date: string, index: number) => ({
        date,
        weatherCode: weatherData.daily.weather_code[index],
        tempMax: weatherData.daily.temperature_2m_max[index],
        tempMin: weatherData.daily.temperature_2m_min[index],
        precipitationProbability: weatherData.daily.precipitation_probability_max[index],
      })),
    };

    console.log('Weather data:', result);

    return new Response(
      JSON.stringify(result),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error in get-weather:', error);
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
