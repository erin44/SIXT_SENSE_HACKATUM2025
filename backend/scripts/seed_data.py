import asyncio
import httpx
from datetime import datetime, timedelta
import random
import sys
import os

# Add backend directory to path so we can import app modules
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))

from app.database import SessionLocal
from app.models import Booking
from app.config import settings

async def create_sixt_booking(client, pickup_date, return_date):
    """Create a booking via SIXT API"""
    payload = {
        "customerEmail": "hackatum@sixt.com",
        "customerName": "HackaTUM Hacker",
        "vehicleCategory": "C",  # Compact
        "pickupLocation": "MUC",
        "pickupDate": pickup_date.isoformat(),
        "returnLocation": "MUC",
        "returnDate": return_date.isoformat(),
        "currency": "EUR"
    }
    
    print(f"Creating booking for {pickup_date}...")
    response = await client.post(f"{settings.sixt_api_base}/api/booking", json=payload)
    response.raise_for_status()
    return response.json()

async def get_vehicle_options(client, booking_id):
    """Get available vehicles"""
    response = await client.get(f"{settings.sixt_api_base}/api/booking/{booking_id}/vehicles")
    if response.status_code == 200:
        return response.json().get("deals", [])
    return []

async def assign_vehicle(client, booking_id, vehicle_id):
    """Assign a vehicle"""
    await client.post(f"{settings.sixt_api_base}/api/booking/{booking_id}/vehicles/{vehicle_id}")

async def complete_booking(client, booking_id):
    """Complete the booking"""
    await client.post(f"{settings.sixt_api_base}/api/booking/{booking_id}/complete")

async def seed_data():
    db = SessionLocal()
    async with httpx.AsyncClient() as client:
        try:
            # Clear existing bookings first
            print("🧹 Clearing existing bookings...")
            db.query(Booking).delete()
            db.commit()
            print("✅ Existing bookings cleared\n")
            
            # Vehicle categories to test with
            categories = ["C", "E", "S", "F", "M", "L"]  # Compact, Economy, Standard, Fullsize, Mini, Luxury

            # Create 12 bookings total: 1 completed, 11 pending
            for i in range(12):
                # Dates
                start = datetime.utcnow() + timedelta(days=random.randint(1, 15))
                end = start + timedelta(days=random.randint(2, 7))

                # Calculate rental days for price calculation
                rental_days = (end - start).days
                if rental_days < 1:
                    rental_days = 1

                # Use different vehicle categories
                vehicle_category = categories[i % len(categories)]

                print(f"\n{'='*60}")
                print(f"📦 Creating booking {i+1}/12 (Category: {vehicle_category})")
                print(f"{'='*60}")
                
                # 1. Create Booking
                sixt_booking = await create_sixt_booking(client, start, end)
                booking_id = sixt_booking.get("id") or sixt_booking.get("bookingId")
                
                print(f"✅ Created booking: {booking_id}")
                
                # 2. Get Vehicles & Pick One
                vehicles = await get_vehicle_options(client, booking_id)
                selected_vehicle = None
                vehicle_data = None
                
                if vehicles:
                    # Pick from top 3 available vehicles
                    deal = random.choice(vehicles[:min(3, len(vehicles))])
                    selected_vehicle = deal["vehicle"]
                    
                    # Calculate price - CRITICAL FIX: divide by rental days for daily rate
                    vehicle_cost = selected_vehicle.get("vehicleCost", {}).get("value", 0)
                    if vehicle_cost:
                        # vehicleCost is total rental in cents, convert to daily rate in euros
                        price = vehicle_cost / 100 / rental_days
                        print(f"  💰 Calculated daily rate from vehicleCost: {vehicle_cost}/100/{rental_days} = €{price:.2f}/day")
                    else:
                        # Fallback to pricing fields
                        total_price = deal["pricing"].get("totalPrice", {}).get("amount")
                        display_price = deal["pricing"]["displayPrice"]["amount"]
                        price = (total_price or display_price or 0) / rental_days if rental_days > 0 else 0
                        print(f"  💰 Calculated daily rate from pricing: {total_price or display_price}/{rental_days} = €{price:.2f}/day")
                    
                    vehicle_data = {
                        "id": selected_vehicle["id"],
                        "name": f"{selected_vehicle['brand']} {selected_vehicle['model']}",
                        "category": selected_vehicle["groupType"],
                        "price": price,
                        "currency": deal["pricing"]["displayPrice"]["currency"],
                        "image": selected_vehicle.get("images", [None])[0],
                        "transmissionType": selected_vehicle.get("transmissionType"),
                        "fuelType": selected_vehicle.get("fuelType"),
                        "passengersCount": selected_vehicle.get("passengersCount"),
                        "bagsCount": selected_vehicle.get("bagsCount"),
                    }
                    
                    print(f"  📍 Vehicle: {vehicle_data['name']} - €{price:.2f}/day ({rental_days} days)")
                    
                    # 3. Assign Vehicle (for first 2)
                    if i < 2:
                        print(f"  🔗 Assigning vehicle to booking...")
                        await assign_vehicle(client, booking_id, vehicle_data["id"])
                else:
                    print(f"  ⚠️ No vehicles available, using default price")
                
                # Determine status: first one completed, rest pending
                status = "completed" if i == 0 else "pending"
                # base_price should be DAILY rate, not total
                daily_rate = vehicle_data["price"] if vehicle_data else 100.00
                # total_price is the total for the entire rental period
                total_for_rental = daily_rate * rental_days

                print(f"  📊 Pricing summary:")
                print(f"     Daily rate: €{daily_rate:.2f}/day")
                print(f"     Rental days: {rental_days}")
                print(f"     Total: €{total_for_rental:.2f}")

                # 4. Save to DB
                db_booking = Booking(
                    booking_id=booking_id,
                    customer_email="hackatum@sixt.com",
                    customer_name="HackaTUM Hacker",
                    vehicle_category=vehicle_category,
                    pickup_location="MUC",
                    pickup_date=start,
                    return_location="MUC",
                    return_date=end,
                    base_price=daily_rate,  # Store DAILY rate, not total
                    currency="EUR",
                    status=status,
                    selected_vehicle_id=vehicle_data["id"] if vehicle_data else None,
                    selected_vehicle_data=vehicle_data,
                    raw_booking_data=sixt_booking,
                    total_price=total_for_rental  # Store total for entire rental
                )
                
                # 5. Complete the first one via API
                if i == 0:
                    print(f"  ✅ Completing booking via SIXT API...")
                    await complete_booking(client, booking_id)
                
                db.add(db_booking)
                print(f"  💾 Saved to database with status: {status}")
            
            db.commit()
            
            print(f"\n{'='*60}")
            print("✅ Database seeded successfully!")
            print(f"{'='*60}")
            print("📊 Summary:")
            print("  - Total bookings: 12")
            print("  - Completed: 1")
            print("  - Pending: 11")
            print(f"{'='*60}\n")
            
        except Exception as e:
            print(f"\n❌ Error seeding data: {e}")
            import traceback
            traceback.print_exc()
            db.rollback()
        finally:
            db.close()

if __name__ == "__main__":
    asyncio.run(seed_data())
