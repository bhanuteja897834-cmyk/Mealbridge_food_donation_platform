
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.db.database import get_db

from app.models.user import User
from app.models.donation import Donation
from app.models.food_request import FoodRequest
from app.models.allocation import Allocation

from app.core.dependencies import require_role
from app.algorithms.greedy_allocator import greedy_allocate

from app.schemas.allocation import (
    AllocationRunResponse,
    AllocationHistoryItem
)


router = APIRouter(
    prefix="/allocations",
    tags=["Allocations"]
)


# -------------------------------------------------
# RUN GREEDY ALLOCATION
# -------------------------------------------------

@router.post("/run", response_model=AllocationRunResponse)
def run_allocation(
    current_user: User = Depends(require_role("ngo")),
    db: Session = Depends(get_db)
):
    current_time = datetime.now(timezone.utc)

    try:
        # 1. Fetch available donations
        donations = db.query(Donation).filter(
            Donation.status == "available",
            Donation.available_quantity > 0,
            Donation.expiry_time > current_time
        ).all()

        # 2. Fetch only this NGO's active requests
        requests = db.query(FoodRequest).filter(
            FoodRequest.ngo_id == current_user.id,
            FoodRequest.status.in_([
                "open",
                "partially_fulfilled"
            ]),
            FoodRequest.remaining_quantity > 0,
            FoodRequest.required_by > current_time
        ).all()

        if not donations or not requests:
            return {
                "message": "No eligible donations or requests found",
                "total_allocated": 0,
                "allocations": []
            }

        # 3. Run greedy algorithm
        allocation_plan = greedy_allocate(
            donations,
            requests
        )

        if not allocation_plan:
            return {
                "message": "No compatible allocations found",
                "total_allocated": 0,
                "allocations": []
            }

        # 4. Create lookup dictionaries
        donation_map = {
            donation.id: donation
            for donation in donations
        }

        request_map = {
            request.id: request
            for request in requests
        }

        # 5. Save allocations and update quantities
        for item in allocation_plan:

            donation = donation_map[item["donation_id"]]
            food_request = request_map[item["request_id"]]

            quantity = item["allocated_quantity"]

            new_allocation = Allocation(
                donation_id=donation.id,
                request_id=food_request.id,
                allocated_quantity=quantity
            )

            db.add(new_allocation)

            donation.available_quantity -= quantity
            food_request.remaining_quantity -= quantity

            if donation.available_quantity == 0:
                donation.status = "allocated"

            if food_request.remaining_quantity == 0:
                food_request.status = "fulfilled"
            else:
                food_request.status = "partially_fulfilled"

        # 6. Commit all database changes together
        db.commit()

        total_allocated = sum(
            item["allocated_quantity"]
            for item in allocation_plan
        )

        return {
            "message": "Allocation completed successfully",
            "total_allocated": total_allocated,
            "allocations": allocation_plan
        }

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Allocation failed. Database changes rolled back."
        )


# -------------------------------------------------
# GET ALLOCATION HISTORY FOR LOGGED-IN NGO
# -------------------------------------------------

@router.get(
    "/history",
    response_model=list[AllocationHistoryItem]
)
def get_allocation_history(
    current_user: User = Depends(require_role("ngo")),
    db: Session = Depends(get_db)
):
    try:
        # Join allocation, request, donation and donor
        history_records = (
            db.query(Allocation, Donation, User)
            .join(
                FoodRequest,
                Allocation.request_id == FoodRequest.id
            )
            .join(
                Donation,
                Allocation.donation_id == Donation.id
            )
            .join(
                User,
                Donation.donor_id == User.id
            )
            # Restrict history to the logged-in NGO
            .filter(
                FoodRequest.ngo_id == current_user.id
            )
            .order_by(
                Allocation.created_at.desc(),
                Allocation.id.desc()
            )
            .all()
        )

        # Prepare response
        history = []

        for allocation, donation, donor in history_records:
            history.append({
                "id": allocation.id,
                "donation_id": allocation.donation_id,
                "request_id": allocation.request_id,
                "food_name": donation.food_name,
                "allocated_quantity": allocation.allocated_quantity,
                "unit": donation.unit,
                "donor_name": donor.name,
                "pickup_location": donation.pickup_location,
                "created_at": allocation.created_at
            })

        return history

    except SQLAlchemyError:
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve allocation history."
        )
