from fastapi import APIRouter, HTTPException
from typing import Dict, Any
import logging
import json

from ..schemas import RecommendationRequest
from ..services.sixt_api import sixt_client
from ..services.openai_service import get_recommendations_completion

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/recommendations")
async def get_recommendations(request: RecommendationRequest):
    """Get AI-powered recommendations for booking using OpenAI"""
    try:
        booking_id = request.bookingId
        booking_data = request.bookingData
        
        # Calculate trip duration first
        trip_duration = 0
        if booking_data.get("return_date") and booking_data.get("pickup_date"):
            from datetime import datetime
            pickup = datetime.fromisoformat(booking_data["pickup_date"].replace('Z', '+00:00'))
            return_date = datetime.fromisoformat(booking_data["return_date"].replace('Z', '+00:00'))
            trip_duration = (return_date - pickup).days
            if trip_duration == 0: trip_duration = 1 # Minimum 1 day
        
        logger.info(f"Generating recommendations for booking {booking_id}. Duration: {trip_duration} days")
        
        # Fetch all options from SIXT API in parallel
        import asyncio
        vehicles_task = sixt_client.get_vehicles(booking_id)
        protections_task = sixt_client.get_protections(booking_id)
        addons_task = sixt_client.get_addons(booking_id)
        
        vehicles_res, protections_res, addons_res = await asyncio.gather(
            vehicles_task, protections_task, addons_task, return_exceptions=True
        )
        
        # Parse vehicles
        vehicles = []
        if not isinstance(vehicles_res, Exception) and vehicles_res.get("deals"):
            vehicles = [
                {
                    "id": deal["vehicle"]["id"],
                    "name": f"{deal['vehicle']['brand']} {deal['vehicle']['model']}",
                    "category": deal["vehicle"]["groupType"],
                    "price": deal["pricing"]["displayPrice"]["amount"],
                    "totalPrice": deal["pricing"]["totalPrice"]["amount"],
                    "currency": deal["pricing"]["displayPrice"]["currency"],
                    "features": [attr["value"] for attr in deal["vehicle"].get("attributes", [])],
                    "acrissCode": deal["vehicle"]["acrissCode"],
                    "image": deal["vehicle"].get("images", [None])[0],
                    "isRecommended": deal["vehicle"].get("isRecommended"),
                    "passengersCount": deal["vehicle"].get("passengersCount"),
                    "bagsCount": deal["vehicle"].get("bagsCount"),
                    "transmissionType": deal["vehicle"].get("transmissionType"),
                    "fuelType": deal["vehicle"].get("fuelType"),
                    "isNewCar": deal["vehicle"].get("is NewCar"),
                    "dealInfo": deal.get("dealInfo"),
                    "discountPercentage": deal["pricing"].get("discountPercentage"),
                    "vehicleCost": deal["vehicle"].get("vehicleCost", {}).get("value"),
                }
                for deal in vehicles_res["deals"]
            ]
            
            # Apply fallback price if needed
            for v in vehicles:
                if v["price"] == 0:
                    # Fallback: Calculate price from vehicleCost if available
                    vehicle_cost_cents = v.get("vehicleCost")
                    base_price = booking_data.get("base_price", 0)
                    
                    if vehicle_cost_cents and base_price:
                        vehicle_cost = vehicle_cost_cents / 100.0
                        diff = vehicle_cost - float(base_price)
                        
                        if diff > 0:
                            # logger.info(f"Applying fallback price for {v['name']}: {diff} EUR total")
                            v["totalPrice"] = diff
                            # Calculate daily price
                            if trip_duration > 0:
                                v["price"] = diff / trip_duration
                            else:
                                v["price"] = diff # Fallback if duration is 0 (shouldn't happen for valid bookings)
                            
                            # Update currency if needed (assuming EUR for now as base_price is usually EUR)
                            if not v["currency"]:
                                v["currency"] = "EUR"
        
        # Parse protections
        protections = []
        if not isinstance(protections_res, Exception) and protections_res.get("protectionPackages"):
            protections = [
                {
                    "id": pkg["id"],
                    "name": pkg["name"],
                    "description": ", ".join([inc["title"] for inc in pkg.get("includes", [])]),
                    "price": pkg["price"]["displayPrice"]["amount"],
                    "currency": pkg["price"]["displayPrice"]["currency"],
                    "coverage": [inc["title"] for inc in pkg.get("includes", [])],
                    "coverageDetails": [
                        {"title": inc["title"], "description": inc.get("description")}
                        for inc in pkg.get("includes", [])
                    ],
                    "ratingStars": pkg.get("ratingStars"),
                    "deductible": pkg.get("deductibleAmount", {}).get("value", 0),
                    "discountPercentage": pkg["price"].get("discountPercentage", 0),
                }
                for pkg in protections_res["protectionPackages"]
                if pkg["id"] != "1"  # Filter out "I don't need protection"
            ]
        
        # Parse addons
        addons = []
        if not isinstance(addons_res, Exception) and addons_res.get("addons"):
            for addon_group in addons_res["addons"]:
                for option in addon_group.get("options", []):
                    addons.append({
                        "id": option["chargeDetail"]["id"],
                        "name": option["chargeDetail"]["title"],
                        "description": option["chargeDetail"].get("description"),
                        "price": option["additionalInfo"]["price"]["displayPrice"]["amount"],
                        "currency": option["additionalInfo"]["price"]["displayPrice"]["currency"],
                        "iconUrl": option["chargeDetail"].get("iconUrl"),
                        "groupName": addon_group["name"],
                    })
        
        current_vehicle = next((v for v in vehicles if v["category"] == booking_data.get("vehicle_category")), vehicles[0] if vehicles else None)
        
        # Create system prompt (simplified version)
        system_prompt = f"""You're Sarah, a warm SIXT rental specialist. Provide personalized recommendations based on the customer's trip.

CUSTOMER TRIP:
- Location: {booking_data.get('pickup_location')}
- Duration: {trip_duration} days
- Current vehicle: {current_vehicle['name'] if current_vehicle else 'Unknown'}
- Budget: €{booking_data.get('base_price', 0)}

AVAILABLE OPTIONS:
Vehicles: {json.dumps([{"id": v["id"], "name": v["name"], "price": v["price"], "passengers": v.get("passengersCount"), "bags": v.get("bagsCount")} for v in vehicles[:5]], indent=2)}

Protections: {json.dumps([{"id": p["id"], "name": p["name"], "price": p["price"], "deductible": p.get("deductible")} for p in protections[:3]], indent=2)}

Add-ons: {json.dumps([{"id": a["id"], "name": a["name"], "price": a["price"]} for a in addons[:5]], indent=2)}

RESPOND IN JSON:
{{
  "currentVehicleInsight": "Brief comment about current choice",
  "recommendedVehicle": {{"id": "vehicle_id", "name": "Vehicle Name", "bullets": ["Reason 1", "Reason 2"]}},
  "recommendedProtection": {{"id": "protection_id", "name": "Protection Name", "bullets": ["Reason 1"]}},
  "recommendedAddons": [{{"id": "addon_id", "name": "Add-on Name", "bullets": ["Reason"]}}],
  "totalUpgradeValue": "€XX.XX",
  "summary": "Encouraging summary"
}}"""
        
        # Get AI completion
        ai_response = await get_recommendations_completion(
            system_prompt,
            "Analyze this booking and provide your best recommendations."
        )
        
        # Parse AI response
        try:
            # Extract JSON from markdown code blocks if present
            json_match = ai_response
            if "```json" in ai_response:
                json_match = ai_response.split("```json")[1].split("```")[0].strip()
            elif "```" in ai_response:
                json_match = ai_response.split("```")[1].split("```")[0].strip()
            
            recommendations = json.loads(json_match)
        except Exception as e:
            logger.error(f"Failed to parse AI response: {e}")
            # Fallback recommendations
            recommendations = {
                "recommendedVehicle": vehicles[0] if vehicles else None,
                "recommendedProtection": protections[1] if len(protections) > 1 else None,
                "recommendedAddons": [],
                "summary": "Unable to generate personalized recommendations at this time."
            }
        
        return {
            "recommendations": recommendations,
            "vehicles": vehicles,
            "protections": protections,
            "addons": addons,
            "currentVehicle": current_vehicle,
        }
        
    except Exception as e:
        logger.error(f"Error generating recommendations: {e}")
        raise HTTPException(status_code=400, detail=str(e))
