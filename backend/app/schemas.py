from pydantic import BaseModel, Field
from typing import Optional, List, Any, Dict, Union
from datetime import datetime
from decimal import Decimal
from uuid import UUID


class BookingCreate(BaseModel):
    customerEmail: str
    customerName: str
    vehicleCategory: str
    pickupLocation: str
    pickupDate: datetime
    returnLocation: str
    returnDate: datetime
    basePrice: Optional[Decimal] = None
    currency: Optional[str] = "EUR"


class BookingUpdate(BaseModel):
    selected_vehicle_id: Optional[str] = None
    selected_vehicle_data: Optional[Dict[str, Any]] = None
    selected_protection_id: Optional[str] = None
    selected_protection_data: Optional[Dict[str, Any]] = None
    selected_addons: Optional[List[Dict[str, Any]]] = None
    total_price: Optional[Decimal] = None
    status: Optional[str] = None


class BookingResponse(BaseModel):
    id: Optional[Union[UUID, str]] = None
    booking_id: Optional[str] = None
    customer_email: Optional[str] = None
    customer_name: Optional[str] = None
    vehicle_category: Optional[str] = None
    pickup_location: Optional[str] = None
    pickup_date: Optional[datetime] = None
    return_location: Optional[str] = None
    return_date: Optional[datetime] = None
    base_price: Optional[float] = None
    currency: Optional[str] = None
    status: Optional[str] = None
    selected_vehicle_id: Optional[str] = None
    selected_vehicle_data: Optional[Dict[str, Any]] = None
    selected_protection_id: Optional[str] = None
    selected_protection_data: Optional[Dict[str, Any]] = None
    selected_addons: Optional[List[Dict[str, Any]]] = None
    total_price: Optional[float] = None
    raw_booking_data: Optional[Dict[str, Any]] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    existingDbRecord: Optional["BookingResponse"] = None
    
    class Config:
        from_attributes = True


class RecommendationRequest(BaseModel):
    bookingId: str
    bookingData: Dict[str, Any]


class VoiceChatRequest(BaseModel):
    messages: List[Dict[str, str]]
    extractContext: Optional[bool] = False
    currentContext: Optional[Dict[str, Any]] = None


class CarControlRequest(BaseModel):
    action: str  # lock, unlock, flash_lights
