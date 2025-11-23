#!/usr/bin/env python
"""Simple database setup - creates all tables"""

from app.database import engine
from app.models import Base

print("Creating database tables...")
Base.metadata.create_all(bind=engine)
print("✅ Database tables created!")
