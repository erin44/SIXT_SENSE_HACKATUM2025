from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Union, Dict, List
import httpx
import logging

router = APIRouter()
logger = logging.getLogger(__name__)


class POIRequest(BaseModel):
    location: Union[str, Dict[str, float]]


@router.post("/pois")
async def get_pois(request: POIRequest):
    """Get points of interest (restaurants, gas stations) near a location"""
    try:
        location = request.location
        
        # Handle location geocoding
        if isinstance(location, str):
            # Geocode the location string
            logger.info(f"Geocoding location: {location}")
            
            async def try_geocode(search_term: str):
                url = f"https://geocoding-api.open-meteo.com/v1/search?name={search_term}&count=1&language=en&format=json"
                async with httpx.AsyncClient() as client:
                    response = await client.get(url)
                    data = response.json()
                    return data.get("results", [None])[0]
            
            geocode_result = await try_geocode(location)
            
            # Try fallback strategies
            if not geocode_result:
                # Remove common keywords
                import re
                cleaned = re.sub(r'\b(Airport|International|Station|Central|Hauptbahnhof|Flughafen)\b', '', location, flags=re.IGNORECASE).strip()
                if cleaned != location:
                    logger.info(f"Trying cleaned location: {cleaned}")
                    geocode_result = await try_geocode(cleaned)
            
            if not geocode_result:
                # Try first word
                first_word = location.split()[0]
                if len(first_word) > 2:
                    logger.info(f"Trying first word: {first_word}")
                    geocode_result = await try_geocode(first_word)
            
            if not geocode_result:
                raise HTTPException(status_code=404, detail=f"Could not find coordinates for location: {location}")
            
            lat = geocode_result["latitude"]
            lng = geocode_result["longitude"]
        elif isinstance(location, dict) and "lat" in location and "lng" in location:
            lat = location["lat"]
            lng = location["lng"]
        else:
            raise HTTPException(status_code=400, detail="Location must be a string or object with lat and lng")
        
        logger.info(f"Fetching POIs near {lat}, {lng}")
        
        # Query Overpass API for restaurants and gas stations
        radius = 5000  # 5km
        overpass_query = f"""
        [out:json][timeout:25];
        (
            node["amenity"="restaurant"](around:{radius},{lat},{lng});
            node["amenity"="cafe"](around:{radius},{lat},{lng});
            node["amenity"="fast_food"](around:{radius},{lat},{lng});
            node["amenity"="fuel"](around:{radius},{lat},{lng});
        );
        out body;
        """
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://overpass-api.de/api/interpreter",
                data={"data": overpass_query},
                headers={"Content-Type": "application/x-www-form-urlencoded"},
                timeout=30.0
            )
            response.raise_for_status()
            data = response.json()
        
        logger.info(f"Overpass returned {len(data.get('elements', []))} POIs")
        
        restaurants = []
        gas_stations = []
        
        for element in data.get("elements", []):
            tags = element.get("tags", {})
            poi = {
                "name": tags.get("name") or tags.get("brand") or "Unnamed",
                "address": format_address(tags),
                "coordinates": [element["lon"], element["lat"]],
                "type": tags.get("amenity"),
            }
            
            if tags.get("amenity") in ["restaurant", "cafe", "fast_food"]:
                restaurants.append({**poi, "type": "restaurant"})
            elif tags.get("amenity") == "fuel":
                gas_stations.append({**poi, "type": "gas_station"})
        
        logger.info(f"Processed: {len(restaurants)} restaurants, {len(gas_stations)} gas stations")
        
        return {
            "restaurants": restaurants,
            "gasStations": gas_stations,
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching POIs: {e}")
        raise HTTPException(status_code=400, detail=str(e))


def format_address(tags: dict) -> str:
    """Format address from OSM tags"""
    parts = [
        tags.get("addr:housenumber"),
        tags.get("addr:street"),
        tags.get("addr:city"),
        tags.get("addr:postcode"),
        tags.get("addr:country"),
    ]
    parts = [p for p in parts if p]
    return ", ".join(parts) if parts else "Address not available"
