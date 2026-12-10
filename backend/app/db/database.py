
import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, URL, make_url
from sqlalchemy.orm import sessionmaker, DeclarativeBase

# Load local backend/.env.
# Render environment variables will also be available through os.environ.
BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")

# Prefer hosted DATABASE_URL when configured.
raw_database_url = os.getenv("DATABASE_URL")

if raw_database_url:
    parsed_url = make_url(raw_database_url)

    # Ensure SQLAlchemy uses the installed Psycopg 3 driver.
    if parsed_url.drivername in ("postgres", "postgresql"):
        parsed_url = parsed_url.set(
            drivername="postgresql+psycopg"
        )

    DATABASE_URL = parsed_url

else:
    # Preserve the existing local PostgreSQL configuration.
    DATABASE_URL = URL.create(
        drivername="postgresql+psycopg",
        username=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.getenv("DB_NAME", "mealbridge"),
    )

# Database engine
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True
)

# Database session
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False
)


# Base class for database models
class Base(DeclarativeBase):
    pass


# Provide a database session to API endpoints
def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()
