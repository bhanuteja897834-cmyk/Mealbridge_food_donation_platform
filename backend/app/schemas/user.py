
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, ConfigDict


# Data accepted during public registration
# Admin registration is intentionally not allowed.
class UserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)

    email: EmailStr

    password: str = Field(min_length=8, max_length=128)

    role: Literal["donor", "ngo"]


# Data returned to the frontend
# Supports all three account roles.
class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    role: Literal["donor", "ngo", "admin"]
    created_at: datetime


# Login request
class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


# JWT token response
class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
