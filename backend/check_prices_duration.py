
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
import os

# Database connection
DATABASE_URL = "postgresql://neondb_owner:npg_1NAYj4wECKut@ep-mute-dew-ag7od5co-pooler.c-2.eu-central-1.aws.neon.tech/neondb?sslmode=require"
engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
db = SessionLocal()

try:
    # Fetch recent bookings with dates
    result = db.execute(text("SELECT booking_id, base_price, total_price, pickup_date, return_date, vehicle_category FROM bookings ORDER BY created_at DESC LIMIT 5"))
    bookings = result.fetchall()
    
    print(f"Found {len(bookings)} bookings:")
    for b in bookings:
        print(f"ID: {b.booking_id}")
        print(f"Category: {b.vehicle_category}")
        print(f"Pickup: {b.pickup_date}")
        print(f"Return: {b.return_date}")
        duration = (b.return_date - b.pickup_date).days if b.return_date and b.pickup_date else 0
        print(f"Duration: {duration} days")
        print(f"Base Price: {b.base_price}")
        print(f"Total Price: {b.total_price}")
        if duration > 0:
            print(f"Daily Rate (approx): {b.base_price / duration if b.base_price else 0:.2f}")
        print("-" * 20)
        
except Exception as e:
    print(f"Error: {e}")
finally:
    db.close()
