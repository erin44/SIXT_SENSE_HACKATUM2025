from fastapi import APIRouter
from ..config import settings

router = APIRouter()


@router.get("/token")
async def get_mapbox_token():
    """Return Mapbox public token"""
    return {"token": settings.mapbox_public_token}
