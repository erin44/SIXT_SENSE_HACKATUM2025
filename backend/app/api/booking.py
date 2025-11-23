from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import logging
from datetime import datetime
from decimal import Decimal

from ..database import get_db
from ..models import Booking
from ..schemas import BookingCreate, BookingResponse, BookingUpdate
from ..services.sixt_api import sixt_client


router = APIRouter()
logger = logging.getLogger(__name__)

def calculate_booking_total(booking: Booking) -> float:
    """Calculate total price based on vehicle, protection, and addons"""
    total = 0.0
    
    # Calculate rental days
    rental_days = (booking.return_date - booking.pickup_date).days
    if rental_days < 1:
        rental_days = 1
        
    # 1. Vehicle Price
    if booking.selected_vehicle_data:
        # If we have a selected vehicle, use its price
        vehicle_price = float(booking.selected_vehicle_data.get("price", 0))
        total += (vehicle_price * rental_days)
    elif booking.base_price:
        # Fallback to base price
        total += (float(booking.base_price) * rental_days)
        
    # 2. Protection Price
    if booking.selected_protection_data:
        protection_price = float(booking.selected_protection_data.get("price", 0))
        total += (protection_price * rental_days)
        
    # 3. Addons Price
    if booking.selected_addons:
        for addon in booking.selected_addons:
            addon_price = float(addon.get("price", 0))
            total += (addon_price * rental_days)
            
    return round(total, 2)


@router.post("/booking", response_model=BookingResponse)
async def create_booking(booking_data: BookingCreate, db: Session = Depends(get_db)):
    """Create a new booking via SIXT API and store in database"""
    try:
        # Prepare data for SIXT API
        sixt_booking_data = {
            "customerEmail": booking_data.customerEmail,
           "customerName": booking_data.customerName,
            "vehicleCategory": booking_data.vehicleCategory,
            "pickupLocation": booking_data.pickupLocation,
            "pickupDate": booking_data.pickupDate.isoformat(),
            "returnLocation": booking_data.returnLocation,
            "returnDate": booking_data.returnDate.isoformat(),
            "currency": booking_data.currency or "EUR",
        }
        
        # Create booking via SIXT API
        logger.info(f"Creating booking via SIXT API")
        sixt_booking = await sixt_client.create_booking(sixt_booking_data)
        
        created_booking_id = sixt_booking.get("id") or sixt_booking.get("bookingId")
        
        # Fetch vehicle data and pricing
        vehicle_data = None
        base_price = booking_data.basePrice
        
        try:
            logger.info(f"Fetching vehicle data for booking {created_booking_id}")
            booking_details = await sixt_client.get_booking(created_booking_id)
            booked_category = booking_details.get("bookedCategory")
            
            # Calculate rental days for price calculation
            rental_days = (booking_data.returnDate - booking_data.pickupDate).days
            if rental_days < 1:
                rental_days = 1
            
            if booked_category:
                vehicles_response = await sixt_client.get_vehicles(created_booking_id)
                
                if vehicles_response.get("deals"):
                    deal = next((d for d in vehicles_response["deals"] 
                               if d["vehicle"]["acrissCode"] == booked_category), None)
                    
                    if deal:
                        # Improved price calculation - FIXED: divide by rental days
                        vehicle_cost_value = deal["vehicle"].get("vehicleCost", {}).get("value")
                        
                        calculated_price = 0
                        if vehicle_cost_value:
                            # vehicleCost is total rental in cents, convert to daily rate
                            calculated_price = vehicle_cost_value / 100 / rental_days
                        else:
                            # Fallback to pricing fields
                            price_info = deal["pricing"].get("displayPrice") or deal["pricing"].get("totalPrice")
                            if price_info and price_info.get("amount"):
                                calculated_price = price_info["amount"] / rental_days

                        vehicle_data = {
                            "id": deal["vehicle"]["id"],
                            "name": f"{deal['vehicle']['brand']} {deal['vehicle']['model']}",
                            "category": deal["vehicle"]["groupType"],
                            "price": calculated_price,
                            "currency": deal["pricing"]["displayPrice"]["currency"],
                            "features": [attr["value"] for attr in deal["vehicle"].get("attributes", [])],
                            "acrissCode": deal["vehicle"]["acrissCode"],
                            "image": deal["vehicle"].get("images", [None])[0],
                            "passengersCount": deal["vehicle"].get("passengersCount"),
                            "bagsCount": deal["vehicle"].get("bagsCount"),
                            "transmissionType": deal["vehicle"].get("transmissionType"),
                            "fuelType": deal["vehicle"].get("fuelType"),
                            "isNewCar": deal["vehicle"].get("isNewCar"),
                        }
                        base_price = calculated_price
        except Exception as e:
            logger.error(f"Error fetching vehicle data: {e}")
        
        # Fetch and assign default protection
        protection_data = None
        total_price = base_price
        
        try:
            logger.info(f"Fetching protections for booking {created_booking_id}")
            protections_response = await sixt_client.get_protections(created_booking_id)
            
            if protections_response.get("deals") and len(protections_response["deals"]) > 0:
                default_protection = protections_response["deals"][0]
                protection_price = (default_protection["pricing"].get("totalPrice", {}).get("amount") or 
                                  default_protection["pricing"]["displayPrice"]["amount"] or 0)
                
                protection_data = {
                    "id": default_protection["coverage"]["id"],
                    "name": default_protection["coverage"]["name"],
                    "description": default_protection["coverage"]["name"],
                    "price": protection_price,
                    "currency": default_protection["pricing"]["displayPrice"]["currency"],
                    "coverage": [d["title"] for d in default_protection["coverage"].get("coverageDetails", [])],
                    "coverageDetails": default_protection["coverage"].get("coverageDetails", []),
                    "deductible": default_protection["coverage"].get("deductible", {}).get("amount", 0),
                }
                
                # Assign protection via SIXT API
                await sixt_client.assign_protection(created_booking_id, protection_data["id"])
                
                # Calculate total price
                rental_days = (booking_data.returnDate - booking_data.pickupDate).days
                if rental_days < 1:
                    rental_days = 1
                # base_price is daily rate, protection_price is also daily rate
                total_price = ((base_price or 0) * rental_days) + (protection_price * rental_days)
        except Exception as e:
            logger.error(f"Error assigning default protection: {e}")
        
        # Store in database
        db_booking = Booking(
            booking_id=created_booking_id,
            customer_email=booking_data.customerEmail,
            customer_name=booking_data.customerName,
            vehicle_category=booking_data.vehicleCategory,
            pickup_location=booking_data.pickupLocation,
            pickup_date=booking_data.pickupDate,
            return_location=booking_data.returnLocation,
            return_date=booking_data.returnDate,
            base_price=base_price,
            currency=vehicle_data.get("currency") if vehicle_data else booking_data.currency,
            status="pending",
            raw_booking_data=sixt_booking,
            selected_vehicle_data=vehicle_data,
            selected_vehicle_id=vehicle_data["id"] if vehicle_data else None,
            selected_protection_data=protection_data,
            selected_protection_id=protection_data["id"] if protection_data else None,
            total_price=total_price,
        )
        
        db.add(db_booking)
        db.commit()
        db.refresh(db_booking)
        
        return db_booking
        
    except Exception as e:
        logger.error(f"Error creating booking: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/booking/{booking_id}")
async def get_booking(booking_id: str, db: Session = Depends(get_db)):
    """Fetch booking from database first, then optionally enrich with SIXT API data"""
    try:
        # Check database first - this allows testing with seeded bookings
        logger.info(f"Checking database for booking {booking_id}")
        db_booking = db.query(Booking).filter(Booking.booking_id == booking_id).first()
        
        db_booking_dict = None
        if db_booking:
            # Convert to dict
            db_booking_dict = {}
            for column in db_booking.__table__.columns:
                value = getattr(db_booking, column.name)
                if isinstance(value, Decimal):
                    value = float(value)
                db_booking_dict[column.name] = value
            
            logger.info(f"Found booking {booking_id} in database")
            
            # Try to enrich with SIXT API data but don't fail if unavailable
            try:
                logger.info(f"Attempting to enrich booking {booking_id} from SIXT API")
                sixt_booking = await sixt_client.get_booking(booking_id)
                
                # Fetch vehicle data
                vehicle_data = None
                vehicle_id = sixt_booking.get("selectedVehicle", {}).get("id") or sixt_booking.get("assignedVehicleId")
                booked_category = sixt_booking.get("bookedCategory")
                
                if vehicle_id or booked_category:
                    try:
                        vehicles_response = await sixt_client.get_vehicles(booking_id)
                        
                        if vehicles_response.get("deals"):
                            deal = next((d for d in vehicles_response["deals"] 
                                       if d["vehicle"]["id"] == vehicle_id or 
                                       d["vehicle"]["acrissCode"] == booked_category), None)
                            
                            if deal:
                                # Calculate rental days for price calculation
                                rental_days = (db_booking.return_date - db_booking.pickup_date).days
                                if rental_days < 1:
                                    rental_days = 1
                                
                                vehicle_cost = deal["vehicle"].get("vehicleCost", {}).get("value", 0)
                                # FIXED: divide by rental days for daily rate
                                daily_price = (vehicle_cost / 100 / rental_days) if vehicle_cost else (
                                    (deal["pricing"].get("totalPrice", {}).get("amount") or
                                     deal["pricing"]["displayPrice"]["amount"] or 0) / rental_days
                                )
                                
                                vehicle_data = {
                                    "id": deal["vehicle"]["id"],
                                    "name": f"{deal['vehicle']['brand']} {deal['vehicle']['model']}",
                                    "category": deal["vehicle"]["groupType"],
                                    "price": daily_price,
                                    "currency": deal["pricing"]["displayPrice"]["currency"],
                                    "features": [attr["value"] for attr in deal["vehicle"].get("attributes", [])],
                                    "acrissCode": deal["vehicle"]["acrissCode"],
                                    "image": deal["vehicle"].get("images", [None])[0],
                                    "isRecommended": deal["vehicle"].get("isRecommended"),
                                    "passengersCount": deal["vehicle"].get("passengersCount"),
                                    "bagsCount": deal["vehicle"].get("bagsCount"),
                                    "transmissionType": deal["vehicle"].get("transmissionType"),
                                    "fuelType": deal["vehicle"].get("fuelType"),
                                    "isNewCar": deal["vehicle"].get("isNewCar"),
                                    "dealInfo": deal.get("dealInfo"),
                                    "discountPercentage": deal["pricing"].get("discountPercentage"),
                                }
                    except Exception as e:
                        logger.warning(f"Error fetching vehicle data from SIXT API: {e}")
                
                # Return combined SIXT + DB data
                # CRITICAL: Update DB with fresh price if available to fix stale high prices
                if vehicle_data and vehicle_data.get("price"):
                    try:
                        # Check if price differs significantly (e.g. > 1 EUR difference)
                        current_db_price = float(db_booking.base_price or 0)
                        new_price = float(vehicle_data["price"])
                        
                        if abs(current_db_price - new_price) > 1.0:
                            logger.info(f"Updating stale price in DB for {booking_id}: {current_db_price} -> {new_price}")
                            db_booking.base_price = new_price
                            db_booking.selected_vehicle_data = vehicle_data

                            # Also update total price if protection is selected
                            # Remember: base_price is DAILY rate, protection price is also DAILY rate
                            rental_days = (db_booking.return_date - db_booking.pickup_date).days
                            if rental_days < 1: rental_days = 1

                            if db_booking.selected_protection_data:
                                protection_price = float(db_booking.selected_protection_data.get("price", 0))
                                db_booking.total_price = (new_price * rental_days) + (protection_price * rental_days)
                            else:
                                db_booking.total_price = new_price * rental_days
                                
                            db.commit()
                            db.refresh(db_booking)
                            
                            # Update the dict we return
                            db_booking_dict["base_price"] = new_price
                            db_booking_dict["total_price"] = float(db_booking.total_price)
                            db_booking_dict["selected_vehicle_data"] = vehicle_data
                    except Exception as update_error:
                        logger.error(f"Error updating stale price in DB: {update_error}")

                return {
                    **sixt_booking,
                    "vehicleData": vehicle_data,
                    "existingDbRecord": db_booking_dict,
                }
            except Exception as sixt_error:
                logger.warning(f"SIXT API unavailable for booking {booking_id}: {sixt_error}")
                # Return DB record even if SIXT API fails
                # This is the KEY fix - we don't fail just because SIXT API is down/doesn't have the booking
                return db_booking_dict
        
        # If not in DB, try SIXT API directly
        logger.info(f"Booking {booking_id} not in database, trying SIXT API")
        sixt_booking = await sixt_client.get_booking(booking_id)
        
        # Fetch vehicle data
        vehicle_data = None
        vehicle_id = sixt_booking.get("selectedVehicle", {}).get("id") or sixt_booking.get("assignedVehicleId")
        booked_category = sixt_booking.get("bookedCategory")
        
        if vehicle_id or booked_category:
            try:
                vehicles_response = await sixt_client.get_vehicles(booking_id)
                
                if vehicles_response.get("deals"):
                    deal = next((d for d in vehicles_response["deals"] 
                               if d["vehicle"]["id"] == vehicle_id or 
                               d["vehicle"]["acrissCode"] == booked_category), None)
                    
                    if deal:
                        # Get booking from DB to calculate rental days (it's not in SIXT API response)
                        db_booking_for_days = db.query(Booking).filter(Booking.booking_id == booking_id).first()
                        if db_booking_for_days:
                            rental_days = (db_booking_for_days.return_date - db_booking_for_days.pickup_date).days
                            if rental_days < 1:
                                rental_days = 1
                        else:
                            rental_days = 1  # Fallback
                        
                        # Improved price calculation - FIXED: divide by rental days
                        vehicle_cost_value = deal["vehicle"].get("vehicleCost", {}).get("value")
                        
                        calculated_price = 0
                        if vehicle_cost_value:
                            # vehicleCost is total rental in cents, convert to daily rate
                            calculated_price = vehicle_cost_value / 100 / rental_days
                        else:
                            # Fallback to pricing fields
                            price_info = deal["pricing"].get("displayPrice") or deal["pricing"].get("totalPrice")
                            if price_info and price_info.get("amount"):
                                calculated_price = price_info["amount"] / rental_days

                        vehicle_data = {
                            "id": deal["vehicle"]["id"],
                            "name": f"{deal['vehicle']['brand']} {deal['vehicle']['model']}",
                            "category": deal["vehicle"]["groupType"],
                            "price": calculated_price,
                            "currency": deal["pricing"]["displayPrice"]["currency"],
                            "features": [attr["value"] for attr in deal["vehicle"].get("attributes", [])],
                            "acrissCode": deal["vehicle"]["acrissCode"],
                            "image": deal["vehicle"].get("images", [None])[0],
                            "isRecommended": deal["vehicle"].get("isRecommended"),
                            "passengersCount": deal["vehicle"].get("passengersCount"),
                            "bagsCount": deal["vehicle"].get("bagsCount"),
                            "transmissionType": deal["vehicle"].get("transmissionType"),
                            "fuelType": deal["vehicle"].get("fuelType"),
                            "isNewCar": deal["vehicle"].get("isNewCar"),
                            "dealInfo": deal.get("dealInfo"),
                            "discountPercentage": deal["pricing"].get("discountPercentage"),
                        }
            except Exception as e:
                logger.error(f"Error fetching vehicle data: {e}")
        
        # Return SIXT API data
        return {
            **sixt_booking,
            "vehicleData": vehicle_data,
            "existingDbRecord": None,
        }
        
    except Exception as e:
        logger.error(f"Error fetching booking: {e}")
        if "404" in str(e) or "not found" in str(e).lower():
            raise HTTPException(status_code=404, detail=f"Booking {booking_id} not found in database or SIXT API")
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/bookings", response_model=List[BookingResponse])
async def list_bookings(db: Session = Depends(get_db), limit: int = 20):
    """List bookings from database"""
    bookings = db.query(Booking).order_by(Booking.created_at.desc()).limit(limit).all()
    return bookings


@router.post("/booking/{booking_id}/assign/{item_type}")
async def assign_item(
    booking_id: str,
    item_type: str,
    item_id: str,
    item_data: dict = None,
    db: Session = Depends(get_db)
):
    """Assign vehicle, protection, or addon to booking"""
    try:
        if item_type not in ["vehicle", "protection", "addon"]:
            raise HTTPException(status_code=400, detail="Invalid item_type. Must be vehicle, protection, or addon")
        
        # Call SIXT API to assign (Best effort)
        try:
            if item_type == "vehicle":
                await sixt_client.assign_vehicle(booking_id, item_id)
            elif item_type == "protection":
                await sixt_client.assign_protection(booking_id, item_id)
            else:  # addon
                await sixt_client.assign_addon(booking_id, item_id)
        except Exception as e:
            logger.warning(f"SIXT API assignment failed for {item_type} {item_id}: {e}")
            # Continue to update local DB as we want to persist user intent
            
        if item_type == "vehicle":
            update_data = {
                "selected_vehicle_id": item_id,
                "selected_vehicle_data": item_data,
            }
        elif item_type == "protection":
            update_data = {
                "selected_protection_id": item_id,
                "selected_protection_data": item_data,
            }
        else:  # addon
            # Get current addons
            booking = db.query(Booking).filter(Booking.booking_id == booking_id).first()
            current_addons = booking.selected_addons or []
            update_data = {
                "selected_addons": current_addons + [{"id": item_id, **(item_data or {})}]
            }
        
        # Update database
        db.query(Booking).filter(Booking.booking_id == booking_id).update(update_data)
        db.commit()
        
        # Recalculate total price
        booking = db.query(Booking).filter(Booking.booking_id == booking_id).first()
        new_total = calculate_booking_total(booking)
        
        booking.total_price = new_total
        db.commit()
        db.refresh(booking)
        
        return {"booking": booking, "success": True}
        
    except Exception as e:
        logger.error(f"Error assigning {item_type}: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/booking/{booking_id}/complete", response_model=BookingResponse)
async def complete_booking(
    booking_id: str,
    update_data: BookingUpdate,
    db: Session = Depends(get_db)
):
    """Complete/finalize a booking"""
    try:
        # Verify booking exists in DB first
        db_booking = db.query(Booking).filter(Booking.booking_id == booking_id).first()
        if not db_booking:
             # If not in DB, check SIXT API
             try:
                 sixt_booking = await sixt_client.get_booking(booking_id)
                 if not sixt_booking:
                     raise HTTPException(status_code=404, detail=f"Booking {booking_id} not found")
             except Exception:
                 raise HTTPException(status_code=404, detail=f"Booking {booking_id} not found")

        # Try to complete via SIXT API, but don't fail if it errors (e.g. already completed or mock booking)
        sixt_api_warning = None
        try:
            await sixt_client.complete_booking(booking_id)
        except Exception as e:
            logger.warning(f"SIXT API complete_booking failed: {e}")
            sixt_api_warning = str(e)
        
        # Update database
        update_dict = {"status": "confirmed"} # Use 'confirmed' as per other parts of the app
        if update_data.selected_vehicle_data:
            update_dict["selected_vehicle_data"] = update_data.selected_vehicle_data
            update_dict["selected_vehicle_id"] = update_data.selected_vehicle_data.get("id")
        if update_data.selected_protection_data:
            update_dict["selected_protection_data"] = update_data.selected_protection_data
            update_dict["selected_protection_id"] = update_data.selected_protection_data.get("id")
        if update_data.selected_addons:
            update_dict["selected_addons"] = update_data.selected_addons
        if update_data.total_price:
            update_dict["total_price"] = update_data.total_price
            logger.info(f"Setting total_price to: {update_data.total_price}")
        
        # If we found it in DB, update it
        if db_booking:
            for key, value in update_dict.items():
                setattr(db_booking, key, value)
            
            # Force recalculation of total price to ensure consistency
            # This overrides any total_price sent from frontend if it mismatches
            db_booking.total_price = calculate_booking_total(db_booking)
            
            db_booking.updated_at = datetime.utcnow()
            db.commit()
            db.refresh(db_booking)
            logger.info(f"Updated booking {booking_id} in database with status: {db_booking.status}, total_price: {db_booking.total_price}")
            updated_booking = db_booking
        else:
            # If it was only in SIXT API, we might need to create it in DB? 
            # For now, let's assume we only complete bookings that are in our DB or we just return the data
            # But the response model expects a DB-like object.
            # Let's just return a mock object if not in DB, or raise error
             raise HTTPException(status_code=404, detail="Booking not found in local database to update")
        
        return updated_booking
        
    except Exception as e:
        logger.error(f"Error completing booking: {e}")
        raise HTTPException(status_code=400, detail=str(e))
