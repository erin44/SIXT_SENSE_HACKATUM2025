from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
import logging

from ..database import get_db
from ..models import Booking

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/cleanup")
async def cleanup_old_bookings(db: Session = Depends(get_db), days_old: int = 30):
    """Clean up old bookings from the database"""
    try:
        cutoff_date = datetime.utcnow() - timedelta(days=days_old)
        
        # Delete old pending bookings
        deleted_count = db.query(Booking).filter(
            Booking.created_at < cutoff_date,
            Booking.status == "pending"
        ).delete()
        
        db.commit()
        
        logger.info(f"Cleaned up {deleted_count} old bookings")
        
        return {
            "success": True,
            "deleted_count": deleted_count,
            "cutoff_date": cutoff_date.isoformat()
        }
        
    except Exception as e:
        logger.error(f"Error during cleanup: {e}")
        db.rollback()
        return {
            "success": False,
            "error": str(e)
        }
