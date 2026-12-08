from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.db.database import get_db
from app.models.user import User
from app.models.food_request import FoodRequest

from app.schemas.food_request import (
    FoodRequestCreate,
    FoodRequestResponse
)

from app.core.dependencies import require_role


router = APIRouter(
    prefix="/food-requests",
    tags=["Food Requests"]
)


# 1. Create a food request
@router.post("/", response_model=FoodRequestResponse, status_code=201)
def create_food_request(
    request_data: FoodRequestCreate,
    current_user: User = Depends(require_role("ngo")),
    db: Session = Depends(get_db)
):
    # Validate required-by time
    if request_data.required_by <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=422,
            detail="Required-by time must be in the future"
        )

    # Create request using authenticated NGO ID
    new_request = FoodRequest(
        ngo_id=current_user.id,
        food_name=request_data.food_name,
        description=request_data.description,
        quantity=request_data.quantity,
        remaining_quantity=request_data.quantity,
        unit=request_data.unit,
        required_by=request_data.required_by,
        pickup_location=request_data.pickup_location,
        status="open"
    )

    try:
        db.add(new_request)
        db.commit()
        db.refresh(new_request)

        return new_request

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not create food request"
        )


# 2. Get all active food requests
@router.get("/", response_model=list[FoodRequestResponse])
def get_food_requests(
    db: Session = Depends(get_db)
):
    current_time = datetime.now(timezone.utc)

    requests = db.query(FoodRequest).filter(
        FoodRequest.status.in_([
            "open",
            "partially_fulfilled"
        ]),
        FoodRequest.remaining_quantity > 0,
        FoodRequest.required_by > current_time
    ).order_by(
        FoodRequest.required_by.asc()
    ).all()

    return requests