from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv

load_dotenv(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))

from app.api.chat import router as chat_router
from app.api.upload import router as upload_router, UPLOAD_DIR
from app.api.look_card import router as look_card_router
from app.agent.graph import init_graph

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        db_url = os.environ["DATABASE_URL"]
        logging.getLogger("mira.startup").info("Initializing graph with DB: %s", db_url)
        await init_graph(db_url)
        logging.getLogger("mira.startup").info("Graph initialized successfully")
    except Exception:
        logging.getLogger("mira.startup").exception("FATAL: init_graph failed — graph will be None")
        raise
    yield


app = FastAPI(title="Mira", version="0.1.0", lifespan=lifespan)

_cors_origins = [
    "http://localhost:3000",
    "http://localhost:5173",
]
if os.environ.get("CORS_ORIGINS"):
    _cors_origins += [o.strip() for o in os.environ["CORS_ORIGINS"].split(",")]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat_router)
app.include_router(upload_router)
app.include_router(look_card_router)

import os
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")


@app.get("/health")
async def health():
    return {"status": "ok", "service": "mira"}