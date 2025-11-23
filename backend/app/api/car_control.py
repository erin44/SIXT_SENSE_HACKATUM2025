from fastapi import APIRouter, HTTPException
import logging

from ..schemas import CarControlRequest
from ..services.sixt_api import sixt_client

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/{booking_id}/lock")
async def lock_car(booking_id: str):
    """Lock the vehicle"""
    try:
        result = await sixt_client.car_control(booking_id, "lock")
        return {"success": True, "action": "lock", "result": result}
    except Exception as e:
        logger.error(f"Error locking car: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/{booking_id}/unlock")
async def unlock_car(booking_id: str):
    """Unlock the vehicle"""
    try:
        result = await sixt_client.car_control(booking_id, "unlock")
        return {"success": True, "action": "unlock", "result": result}
    except Exception as e:
        logger.error(f"Error unlocking car: {e}")
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/{booking_id}/lights")
async def flash_lights(booking_id: str):
    """Flash the vehicle lights"""
    try:
        result = await sixt_client.car_control(booking_id, "flash")
        return {"success": True, "action": "flash_lights", "result": result}
    except Exception as e:
        logger.error(f"Error flashing lights: {e}")
        raise HTTPException(status_code=400, detail=str(e))
