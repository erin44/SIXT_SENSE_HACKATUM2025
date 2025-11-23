import json
import urllib.request
import urllib.error
from datetime import datetime, timedelta

BASE_URL = "http://localhost:8000/api"

def make_request(url, method="GET", data=None):
    headers = {'Content-Type': 'application/json'}
    if data:
        data = json.dumps(data).encode('utf-8')
    
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode())
    except urllib.error.HTTPError as e:
        print(f"❌ HTTP Error {e.code}: {e.read().decode()}")
        return None
    except Exception as e:
        print(f"❌ Error: {e}")
        return None

def test_price_calculation():
    print("🚀 Starting Price Calculation Verification")
    
    # 1. Create a Booking
    pickup_date = (datetime.now() + timedelta(days=1)).isoformat()
    return_date = (datetime.now() + timedelta(days=4)).isoformat() # 3 days rental
    
    booking_data = {
        "customerEmail": "test@example.com",
        "customerName": "Test User",
        "vehicleCategory": "CDMR",
        "pickupLocation": "MUC",
        "pickupDate": pickup_date,
        "returnLocation": "MUC",
        "returnDate": return_date,
        "basePrice": 100.0,
        "currency": "EUR"
    }
    
    print("\n1. Creating Booking...")
    booking = make_request(f"{BASE_URL}/booking", "POST", booking_data)
    if not booking: return
    
    booking_id = booking["booking_id"]
    print(f"✅ Booking created: {booking_id}")
    print(f"   Initial Total Price: {booking.get('total_price')}")
    
    # 2. Assign a Vehicle (simulate upgrade)
    vehicle_data = {
        "id": "premium_car_123",
        "name": "BMW 5 Series",
        "price": 150.0, # Daily price
        "currency": "EUR"
    }
    
    print("\n2. Assigning Premium Vehicle (150 EUR/day)...")
    response = make_request(
        f"{BASE_URL}/booking/{booking_id}/assign/vehicle?item_id=premium_car_123",
        "POST",
        vehicle_data
    )
    if not response: return
        
    updated_booking = response["booking"]
    print(f"✅ Vehicle assigned.")
    print(f"   New Total Price: {updated_booking.get('total_price')}")
    if not response: return
        
    updated_booking = response["booking"]
    print(f"✅ Vehicle assigned.")
    print(f"   New Total Price: {updated_booking.get('total_price')}")
    
    # 3. Assign Protection
    protection_data = {
        "id": "full_protection",
        "name": "Full Protection",
        "price": 20.0, # Daily price
        "currency": "EUR"
    }
    
    print("\n3. Assigning Protection (20 EUR/day)...")
    response = make_request(
        f"{BASE_URL}/booking/{booking_id}/assign/protection?item_id=full_protection",
        "POST",
        protection_data
    )
    if not response: return
        
    updated_booking = response["booking"]
    expected_total = (150.0 * 3) + (20.0 * 3) # 450 + 60 = 510
    print(f"✅ Protection assigned.")
    print(f"   New Total Price: {updated_booking.get('total_price')}")
    print(f"   Expected Total: {expected_total}")
    
    if abs(float(updated_booking.get('total_price')) - expected_total) < 0.1:
        print("✅ Price calculation CORRECT")
    else:
        print("❌ Price calculation INCORRECT")

    # 4. Complete Booking
    print("\n4. Completing Booking...")
    # We send a WRONG total price to verify backend recalculates it
    complete_data = {
        "total_price": 10.0 
    }
    response = make_request(
        f"{BASE_URL}/booking/{booking_id}/complete",
        "POST",
        complete_data
    )
    if not response: return
        
    final_booking = response
    print(f"✅ Booking completed.")
    print(f"   Final Total Price: {final_booking.get('total_price')}")
    
    if abs(float(final_booking.get('total_price')) - expected_total) < 0.1:
        print("✅ Final price verification PASSED (Backend ignored wrong frontend price)")
    else:
        print("❌ Final price verification FAILED")

if __name__ == "__main__":
    test_price_calculation()
