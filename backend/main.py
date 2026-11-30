"""
VaaniFlow — FastAPI Backend
Multilingual workplace intelligence for Indian teams.
Supports 22 Indian languages. No secret keys required to start.
"""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from database import create_db_and_tables, get_session
from seed_data import seed
from routes import meetings, slack_demo, search, translate
from sqlmodel import Session
from database import engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables and seed demo data on startup
    create_db_and_tables()
    with Session(engine) as session:
        seed(session)
    yield


app = FastAPI(
    title="VaaniFlow API",
    description=(
        "Multilingual workplace transcription and search for Indian teams. "
        "Supports 22 Indian languages + Hinglish code-switching. "
        "No API keys required for core functionality."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow frontend on any localhost port and Docker network
ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://localhost:5173",
    "http://localhost:80",
    "http://frontend:80",
    "http://frontend:3000",
    "*",  # prototype only — tighten in production
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(meetings.router)
app.include_router(slack_demo.router)
app.include_router(search.router)
app.include_router(translate.router)


@app.get("/")
def root():
    return {
        "app": "VaaniFlow",
        "description": "Multilingual Workplace Intelligence for Indian Teams",
        "version": "1.0.0",
        "status": "running",
        "api_docs": "/docs",
        "features": {
            "speech_to_text": "Web Speech API (browser-native)",
            "translation": os.getenv("TRANSLATION_PROVIDER", "mymemory"),
            "wispr_flow_integration": "hook ready — set WISPR_FLOW_API_KEY to enable",
            "openai_whisper": "set OPENAI_API_KEY to enable",
            "slack_real": "set SLACK_BOT_TOKEN to enable",
            "languages_supported": 22,
        },
    }


@app.get("/health")
def health():
    return {"status": "ok"}
