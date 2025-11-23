from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import httpx
import logging

router = APIRouter()
logger = logging.getLogger(__name__)


class WeatherRequest(BaseModel):
    location: str
    startDate: Optional[str] = None
    endDate: Optional[str] = None


@router.post("/weather")
async def get_weather(request: WeatherRequest):
    """Get weather forecast for a location"""
    try:
        location = request.location
        
        logger.info(f"Fetching weather for: {location}")
        
        # Geocode the location
        async def try_geocode(search_term: str):
            url = f"https://geocoding-api.open-meteo.com/v1/search?name={search_term}&count=1&language=en&format=json"
            async with httpx.AsyncClient() as client:
                response = await client.get(url)
                data = response.json()
                return data.get("results", [None])[0]
        
        geocode_result = await try_geocode(location)
        
        # Try fallback strategies
        if not geocode_result:
            import re
            cleaned = re.sub(r'\b(Airport|International|Station|Central|Hauptbahnhof|Flughafen)\b', '', location, flags=re.IGNORECASE).strip()
            if cleaned != location:
                logger.info(f"Trying cleaned location: {cleaned}")
                geocode_result = await try_geocode(cleaned)
        
        if not geocode_result:
            first_word = location.split()[0]
            if len(first_word) > 2:
                logger.info(f"Trying first word: {first_word}")
                geocode_result = await try_geocode(first_word)
        
        if not geocode_result:
            raise HTTPException(status_code=404, detail="Location not found")
        
        latitude = geocode_result["latitude"]
        longitude = geocode_result["longitude"]
        logger.info(f"Coordinates: {latitude}, {longitude}")
        
        # Fetch weather from Open-Meteo
        weather_url = f"https://api.open-meteo.com/v1/forecast?latitude={latitude}&longitude={longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto"
        
        async with httpx.AsyncClient() as client:
            response = await client.get(weather_url)
            response.raise_for_status()
            weather_data = response.json()
        
        result = {
            "current": {
                "temperature": weather_data["current"]["temperature_2m"],
                "weatherCode": weather_data["current"]["weather_code"],
                "windSpeed": weather_data["current"]["wind_speed_10m"],
                "humidity": weather_data["current"]["relative_humidity_2m"],
            },
            "daily": [
                {
                    "date": date,
                    "weatherCode": weather_data["daily"]["weather_code"][i],
                    "tempMax": weather_data["daily"]["temperature_2m_max"][i],
                    "tempMin": weather_data["daily"]["temperature_2m_min"][i],
                    "precipitationProbability": weather_data["daily"]["precipitation_probability_max"][i],
                }
                for i, date in enumerate(weather_data["daily"]["time"])
            ],
        }
        
        logger.info("Weather data fetched successfully")
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching weather: {e}")
        raise HTTPException(status_code=400, detail=str(e))
