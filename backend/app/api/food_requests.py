
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.db.database import get_db

from app.models.user import User
from app.models.food_request import FoodRequest

from app.schemas.food_request import (
    FoodRequestCreate,
    FoodRequestBatchCreate,
    FoodRequestResponse
)

from app.core.dependencies import require_role


router = APIRouter(
    prefix="/food-requests",
    tags=["Food Requests"]
)


# =========================================
# 1. CREATE A FOOD REQUEST
# =========================================

@router.post("/", response_model=FoodRequestResponse, status_code=201)
def create_food_request(
    request_data: FoodRequestCreate,
    current_user: User = Depends(require_role("ngo")),
    db: Session = Depends(get_db)
):
    if request_data.required_by <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=422,
            detail="Required-by time must be in the future"
        )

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


# =========================================
# 2. GET FOOD REQUESTS FOR CURRENT NGO
# =========================================

@router.post("/batch", response_model=list[FoodRequestResponse], status_code=201)
def create_food_requests_batch(
    request_data: FoodRequestBatchCreate,
    current_user: User = Depends(require_role("ngo")),
    db: Session = Depends(get_db)
):
    if request_data.required_by <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=422,
            detail="Required-by time must be in the future"
        )

    new_requests = [
        FoodRequest(
            ngo_id=current_user.id,
            food_name=item.food_name.strip(),
            description=(item.description or "").strip(),
            quantity=item.quantity,
            remaining_quantity=item.quantity,
            unit=item.unit,
            required_by=request_data.required_by,
            pickup_location=request_data.pickup_location.strip(),
            status="open"
        )
        for item in request_data.items
    ]

    try:
        db.add_all(new_requests)
        db.commit()

        for food_request in new_requests:
            db.refresh(food_request)

        return new_requests

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Could not create food requests"
        )


@router.get("/", response_model=list[FoodRequestResponse])
def get_food_requests(
    current_user: User = Depends(require_role("ngo")),
    db: Session = Depends(get_db)
):
    current_time = datetime.now(timezone.utc)

    requests = db.query(FoodRequest).join(
        User,
        FoodRequest.ngo_id == User.id
    ).filter(
        FoodRequest.ngo_id == current_user.id,
        User.is_demo == current_user.is_demo,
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


# =========================================
# 3. CANCEL A FOOD REQUEST
# =========================================

@router.delete("/{request_id}")
def cancel_food_request(
    request_id: int,
    current_user: User = Depends(require_role("ngo")),
    db: Session = Depends(get_db)
):
    # Only find requests belonging to this NGO
    # and its own environment (normal or demo).
    food_request = db.query(FoodRequest).join(
        User,
        FoodRequest.ngo_id == User.id
    ).filter(
        FoodRequest.id == request_id,
        FoodRequest.ngo_id == current_user.id,
        User.is_demo == current_user.is_demo
    ).first()

    if not food_request:
        raise HTTPException(
            status_code=404,
            detail="Food request not found"
        )

    # Only active requests can be cancelled.
    if food_request.status not in [
        "open",
        "partially_fulfilled"
    ] or food_request.remaining_quantity <= 0:
        raise HTTPException(
            status_code=400,
            detail="This food request cannot be cancelled"
        )

    try:
        # Soft cancellation: preserve the request and its history.
        food_request.status = "cancelled"

        db.commit()

        return {
            "message": "Food request cancelled successfully",
            "request_id": food_request.id,
            "status": food_request.status
        }

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not cancel food request"
        )
