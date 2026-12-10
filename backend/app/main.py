
import os

from fastapi import FastAPI, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from fastapi.middleware.cors import CORSMiddleware

from app.db.database import engine

# Import API routers
from app.api.users import router as users_router
from app.api.donations import router as donations_router
from app.api.food_requests import router as food_requests_router
from app.api.allocations import router as allocations_router
from app.api.admin import router as admin_router


app = FastAPI(
    title="MealBridge",
    description="Food Donation and Allocation Platform",
    version="1.0.0"
)


# =========================================
# REGISTER API ROUTERS
# =========================================

app.include_router(users_router)
app.include_router(donations_router)
app.include_router(food_requests_router)
app.include_router(allocations_router)
app.include_router(admin_router)


# =========================================
# ROOT ENDPOINT
# =========================================

@app.get("/")
def home():
    return {
        "message": "Welcome to MealBridge!"
    }


# =========================================
# HEALTH CHECK
# =========================================

@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


# =========================================
# DATABASE HEALTH CHECK
# =========================================

@app.get("/db-health")
def database_health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "database": "connected",
            "name": "mealbridge"
        }

    except SQLAlchemyError:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed"
        )


# =========================================
# CORS CONFIGURATION
# =========================================

allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173"
]

# Production frontend URL, configured later on Render.
frontend_url = os.getenv("FRONTEND_URL", "").strip().rstrip("/")

if frontend_url:
    allowed_origins.append(frontend_url)

# Optional additional origins, comma-separated.
extra_origins = os.getenv("CORS_ORIGINS", "")

for origin in extra_origins.split(","):
    origin = origin.strip().rstrip("/")

    if origin:
        allowed_origins.append(origin)

# Remove duplicates.
allowed_origins = list(dict.fromkeys(allowed_origins))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)
