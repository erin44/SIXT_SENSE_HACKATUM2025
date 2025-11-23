# SIXT Sense

AI-powered car rental platform with voice assistant and smart recommendations.

## Quick Start

### 1. Backend Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your DATABASE_URL, OPENAI_API_KEY, etc.

# Setup database
python setup_db.py
python scripts/seed_data.py

# Run backend
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend Setup

```bash
npm install
npm run dev
```

Open `http://localhost:5173`

## What It Does

SIXT Sense is a smart car rental booking platform that:

- **AI Voice Agent**: Talk naturally to book and manage your rental
- **Smart Recommendations**: Get personalized vehicle, protection, and add-on suggestions based on your trip
- **Price Transparency**: See clear daily rates and total costs
- **Car Control**: Lock/unlock your vehicle remotely
- **Trip Integration**: Weather forecasts, POIs, and route planning for your destination

Built with React, FastAPI, PostgreSQL, and OpenAI.
