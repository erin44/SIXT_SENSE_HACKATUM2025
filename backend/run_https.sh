#!/bin/bash
# Run FastAPI backend with HTTPS using self-signed certificate

cd "$(dirname "$0")"

# Create virtual environment if it doesn't exist
if [ ! -d ".venv" ]; then
  echo "Creating virtual environment..."
  python3 -m venv .venv
fi

# Activate virtual environment
source .venv/bin/activate

# Install/upgrade requirements
echo "Installing requirements..."
pip install -r requirements.txt

# Run uvicorn with SSL
uvicorn app.main:app --reload --port 8000 \
  --ssl-keyfile=localhost-key.pem \
  --ssl-certfile=localhost-cert.pem
