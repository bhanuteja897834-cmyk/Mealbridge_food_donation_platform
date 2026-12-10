import os
from pathlib import Path

from dotenv import load_dotenv


# Load backend environment variables
BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")


# Demo login can be enabled or disabled through .env
DEMO_LOGIN_ENABLED = (
    os.getenv("DEMO_LOGIN_ENABLED", "false").lower() == "true"
)


# Dedicated demo accounts
DEMO_ACCOUNTS = {
    "donor": {
        "name": "Demo Food Donor",
        "email": "mealbridge-demo-donor@example.com"
    },
    "ngo": {
        "name": "Demo NGO",
        "email": "mealbridge-demo-ngo@example.com"
    },
    "admin": {
        "name": "Demo Administrator",
        "email": "mealbridge-demo-admin@example.com"
    }
}