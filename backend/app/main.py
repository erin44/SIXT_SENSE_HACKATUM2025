from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import logging

from .config import settings
from .api import booking, recommendations, voice, car_control, mapbox, weather, pois, admin
from .services.sixt_api import sixt_client

# Configure logging
logging.basicConfig(
    level=getattr(logging, settings.log_level),
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Starting up SIXT Sense FastAPI backend...")
    yield
    # Shutdown
    logger.info("Shutting down...")
    await sixt_client.close()


app = FastAPI(
    title="SIXT Sense API",
    description="Backend API for SIXT Sense car rental platform",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Global exception handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Global exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"error": str(exc)}
    )


# Health check
@app.get("/health")
async def health_check():
    return {"status": "healthy", "service": "sixt-sense-api"}


# Include routers
app.include_router(booking.router, prefix="/api", tags=["Booking"])
app.include_router(recommendations.router, prefix="/api", tags=["Recommendations"])
app.include_router(voice.router, prefix="/api/voice", tags=["Voice"])
app.include_router(car_control.router, prefix="/api/car", tags=["Car Control"])
app.include_router(mapbox.router, prefix="/api/mapbox", tags=["Mapbox"])
app.include_router(weather.router, prefix="/api", tags=["Weather"])
app.include_router(pois.router, prefix="/api", tags=["POIs"])
app.include_router(admin.router, prefix="/api/admin", tags=["Admin"])


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.api_host,
        port=settings.api_port,
        reload=True
    )
