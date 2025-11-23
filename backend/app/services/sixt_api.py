import httpx
from typing import Optional, Dict, Any
from ..config import settings
import logging

logger = logging.getLogger(__name__)


class SixtAPIClient:
    """Client for interacting with SIXT API"""
    
    def __init__(self):
        self.base_url = settings.sixt_api_base
        self.client = httpx.AsyncClient(timeout=30.0)
    
    async def create_booking(self, booking_data: Dict[str, Any]) -> Dict[str, Any]:
        """Create a new booking via SIXT API"""
        url = f"{self.base_url}/api/booking"
        response = await self.client.post(url, json=booking_data)
        response.raise_for_status()
        return response.json()
    
    async def get_booking(self, booking_id: str) -> Dict[str, Any]:
        """Fetch booking details from SIXT API"""
        url = f"{self.base_url}/api/booking/{booking_id}"
        response = await self.client.get(url)
        response.raise_for_status()
        return response.json()
    
    async def get_vehicles(self, booking_id: str) -> Dict[str, Any]:
        """Get available vehicles for a booking"""
        url = f"{self.base_url}/api/booking/{booking_id}/vehicles"
        response = await self.client.get(url)
        response.raise_for_status()
        return response.json()
    
    async def get_protections(self, booking_id: str) -> Dict[str, Any]:
        """Get available protection packages"""
        url = f"{self.base_url}/api/booking/{booking_id}/protections"
        response = await self.client.get(url)
        response.raise_for_status()
        return response.json()
    
    async def get_addons(self, booking_id: str) -> Dict[str, Any]:
        """Get available add-ons"""
        url = f"{self.base_url}/api/booking/{booking_id}/addons"
        response = await self.client.get(url)
        response.raise_for_status()
        return response.json()
    
    async def assign_vehicle(self, booking_id: str, vehicle_id: str) -> Dict[str, Any]:
        """Assign a vehicle to a booking"""
        url = f"{self.base_url}/api/booking/{booking_id}/vehicles/{vehicle_id}"
        response = await self.client.post(url)
        response.raise_for_status()
        return response.json()
    
    async def assign_protection(self, booking_id: str, protection_id: str) -> Dict[str, Any]:
        """Assign protection to a booking"""
        url = f"{self.base_url}/api/booking/{booking_id}/protections/{protection_id}"
        response = await self.client.post(url)
        response.raise_for_status()
        return response.json()
    
    async def assign_addon(self, booking_id: str, addon_id: str) -> Dict[str, Any]:
        """Assign an addon to a booking"""
        url = f"{self.base_url}/api/booking/{booking_id}/addons/{addon_id}"
        response = await self.client.post(url)
        response.raise_for_status()
        return response.json()
    
    async def complete_booking(self, booking_id: str) -> Dict[str, Any]:
        """Complete/finalize a booking"""
        url = f"{self.base_url}/api/booking/{booking_id}/complete"
        response = await self.client.post(url)
        response.raise_for_status()
        return response.json()
    
    async def car_control(self, booking_id: str, action: str) -> Dict[str, Any]:
        """Control car functions (lock, unlock, flash lights)"""
        url = f"{self.base_url}/api/booking/{booking_id}/car/{action}"
        response = await self.client.post(url)
        response.raise_for_status()
        return response.json()
    
    async def close(self):
        """Close the HTTP client"""
        await self.client.aclose()


# Singleton instance
sixt_client = SixtAPIClient()
