from sqlalchemy import Column, String, Numeric, TIMESTAMP, func, Index, text
from sqlalchemy.dialects.postgresql import UUID, JSONB, ARRAY
from .database import Base
import uuid


class Booking(Base):
    __tablename__ = "bookings"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    booking_id = Column(String, unique=True, nullable=False, index=True)
    customer_email = Column(String, index=True)
    customer_name = Column(String)
    vehicle_category = Column(String)
    pickup_location = Column(String)
    pickup_date = Column(TIMESTAMP(timezone=True))
    return_location = Column(String)
    return_date = Column(TIMESTAMP(timezone=True))
    base_price = Column(Numeric(10, 2))
    currency = Column(String, default="EUR")
    status = Column(String, default="pending", index=True)
    
    # Selected options
    selected_vehicle_id = Column(String)
    selected_vehicle_data = Column(JSONB)
    selected_protection_id = Column(String)
    selected_protection_data = Column(JSONB)
    selected_addons = Column(JSONB, default=text("'[]'::jsonb"))
    
    # Pricing
    total_price = Column(Numeric(10, 2))
    
    # Extra fields for voice agent
    trip_purpose = Column(String)
    number_of_travelers = Column(Numeric)
    planned_activities = Column(ARRAY(String))
    special_requirements = Column(String)
    budget_preference = Column(String)
    driving_experience = Column(String)
    additional_notes = Column(String)
    
    # Raw API response
    raw_booking_data = Column(JSONB)
    
    # Timestamps
    created_at = Column(TIMESTAMP(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(TIMESTAMP(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now())
    
    __table_args__ = (
        Index('idx_bookings_booking_id', 'booking_id'),
        Index('idx_bookings_customer_email', 'customer_email'),
        Index('idx_bookings_status', 'status'),
    )
