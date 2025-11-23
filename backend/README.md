# SIXT Sense FastAPI Backend

Backend API for the SIXT Sense car rental platform, replacing Supabase Edge Functions with FastAPI.

## Features

- ✅ **12 REST API endpoints** replacing all Supabase Edge Functions
- ✅ **PostgreSQL database** with SQLAlchemy ORM
- ✅ **OpenAI integration** for AI-powered recommendations and voice agent
- ✅ **SIXT API client** for external car rental operations
- ✅ **CORS support** for frontend integration
- ✅ **Comprehensive logging**
- ✅ **Database migrations** with Alembic

## Requirements

- Python 3.11+
- PostgreSQL 14+
- pip or uv for package management

## Setup

### 1. Install Dependencies

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Required environment variables:
- `DATABASE_URL` - PostgreSQL connection string
- `OPENAI_API_KEY` - OpenAI API key for AI features
- `MAPBOX_PUBLIC_TOKEN` - Mapbox token for maps

### 3. Set Up Database

Create tables and seed test data:

```bash
python setup_db.py
python scripts/seed_data.py
```

### 4. Run Development Server

```bash
uvicorn app.main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`

API documentation (Swagger UI): `http://localhost:8000/docs`

### 5. Test the Application

Open your frontend at `http://localhost:5173` (or wherever it's running).

The seeded bookings will have correct pricing where:
- **Base price** = daily rate
- **Total** = daily rate × rental days

## API Endpoints

### Booking
- `POST /api/booking` - Create booking
- `GET /api/booking/{booking_id}` - Get booking details
- `GET /api/bookings` - List bookings
- `POST /api/booking/{booking_id}/assign/{type}` - Assign vehicle/protection/addon
- `POST /api/booking/{booking_id}/complete` - Complete booking

### AI Features
- `POST /api/recommendations` - Get AI-powered recommendations
- `POST /api/voice/chat` - Voice agent conversation

### Car Control
- `POST /api/car/{booking_id}/lock` - Lock vehicle
- `POST /api/car/{booking_id}/unlock` - Unlock vehicle
- `POST /api/car/{booking_id}/lights` - Flash lights

### Utilities
- `GET /api/mapbox/token` - Get Mapbox token
- `POST /api/pois` - Get points of interest
- `POST /api/weather` - Get weather forecast
- `POST /api/admin/cleanup` - Cleanup old bookings

## Database Migrations

Create a new migration:

```bash
alembic revision --autogenerate -m "Description"
```

Apply migrations:

```bash
alembic upgrade head
```

Roll back:

```bash
alembic downgrade -1
```

## Production Deployment

### Docker

```bash
docker build -t sixt-sense-api .
docker run -p 8000:8000 --env-file .env sixt-sense-api
```

### Cloud Platforms

Compatible with:
- Railway
- Render
- Fly.io
- Google Cloud Run
- AWS ECS/Fargate

## Testing

```bash
pytest tests/ -v --cov=app
```

## Architecture

```
app/
├── main.py              # FastAPI app + middleware
├── config.py            # Environment configuration
├── database.py          # SQLAlchemy setup
├── models.py            # Database models
├── schemas.py           # Pydantic request/response schemas
├── api/                 # API route handlers
│   ├── booking.py
│   ├── recommendations.py
│   ├── voice.py
│   └── ...
└── services/            # Business logic
    ├── sixt_api.py      # SIXT API client
    └── openai_service.py
```

## Migration from Supabase

This backend replaces:
- All 12 Supabase Edge Functions → FastAPI endpoints
- Supabase Realtime → SSE (Server-Sent Events)
- Supabase Auth → Not needed (open access for demo)
- Lovable AI Gateway → Direct OpenAI integration

Frontend changes required: Replace `supabase.functions.invoke()` calls with `fetch()` to FastAPI endpoints.
