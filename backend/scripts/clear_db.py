import sys
import os

# Add backend directory to path
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))

from app.database import SessionLocal
from app.models import Booking

def clear_database():
    """Clear all bookings from the database"""
    db = SessionLocal()
    try:
        count = db.query(Booking).delete()
        db.commit()
        print(f"✅ Deleted {count} bookings from database")
    except Exception as e:
        print(f"❌ Error clearing database: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    clear_database()
