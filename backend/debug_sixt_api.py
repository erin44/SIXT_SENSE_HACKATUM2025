
import asyncio
import httpx
import json

# Use the booking ID from the database
BOOKING_ID = "0baYVQu7I9KixMvwx6s8"
SIXT_API_BASE = "https://hackatum25.sixt.io"

async def debug_sixt_api():
    async with httpx.AsyncClient() as client:
        print(f"Fetching booking {BOOKING_ID}...")
        try:
            booking_resp = await client.get(f"{SIXT_API_BASE}/api/booking/{BOOKING_ID}")
            print(f"Booking Response Status: {booking_resp.status_code}")
            if booking_resp.status_code == 200:
                print("Booking Data (Partial):")
                print(json.dumps(booking_resp.json(), indent=2)[:500])
            
            print(f"\nFetching vehicles for {BOOKING_ID}...")
            vehicles_resp = await client.get(f"{SIXT_API_BASE}/api/booking/{BOOKING_ID}/vehicles")
            print(f"Vehicles Response Status: {vehicles_resp.status_code}")
            
            if vehicles_resp.status_code == 200:
                data = vehicles_resp.json()
                if "deals" in data and len(data["deals"]) > 0:
                    print(f"\nFound {len(data['deals'])} deals. Inspecting first 3:")
                    for i, deal in enumerate(data["deals"][:3]):
                        print(f"\n--- Deal {i+1} ---")
                        print(f"Vehicle: {deal['vehicle']['brand']} {deal['vehicle']['model']} ({deal['vehicle']['groupType']})")
                        
                        # Print all pricing related fields
                        print("Pricing Data:")
                        print(json.dumps(deal.get("pricing"), indent=2))
                        
                        print("Vehicle Cost Data:")
                        print(json.dumps(deal["vehicle"].get("vehicleCost"), indent=2))
                        
                        # Check specific fields we use
                        vehicle_cost = deal["vehicle"].get("vehicleCost", {}).get("value")
                        display_price = deal["pricing"].get("displayPrice", {}).get("amount")
                        total_price = deal["pricing"].get("totalPrice", {}).get("amount")
                        
                        print(f"Raw vehicleCost.value: {vehicle_cost}")
                        print(f"Raw displayPrice.amount: {display_price}")
                        print(f"Raw totalPrice.amount: {total_price}")
                else:
                    print("No deals found.")
            else:
                print(f"Error fetching vehicles: {vehicles_resp.text}")
                
        except Exception as e:
            print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(debug_sixt_api())
