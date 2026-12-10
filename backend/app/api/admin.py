from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session, aliased
from sqlalchemy.exc import SQLAlchemyError

from app.db.database import get_db
from app.core.dependencies import require_admin

from app.models.user import User
from app.models.donation import Donation
from app.models.food_request import FoodRequest
from app.models.allocation import Allocation

from app.services.demo_data import reset_demo_workspace


router = APIRouter(
    prefix="/admin",
    tags=["Admin"]
)


# =========================================
# 1. ADMIN DASHBOARD STATISTICS
# =========================================

@router.get("/dashboard")
def get_admin_dashboard(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    now = datetime.now(timezone.utc)

    # -----------------------------------------
    # USER STATISTICS
    # -----------------------------------------

    user_query = db.query(User).filter(
        User.is_demo == admin.is_demo
    )

    total_users = user_query.count()

    total_donors = user_query.filter(
        User.role == "donor"
    ).count()

    total_ngos = user_query.filter(
        User.role == "ngo"
    ).count()

    total_admins = user_query.filter(
        User.role == "admin"
    ).count()

    # -----------------------------------------
    # DONATION STATISTICS
    # -----------------------------------------

    donation_query = db.query(Donation).join(
        User,
        Donation.donor_id == User.id
    ).filter(
        User.is_demo == admin.is_demo
    )

    total_donations = donation_query.count()

    available_donations = donation_query.filter(
        Donation.available_quantity > 0,
        Donation.expiry_time > now,
        Donation.status == "available"
    ).count()

    expired_donations = donation_query.filter(
        Donation.expiry_time <= now
    ).count()

    depleted_donations = donation_query.filter(
        Donation.available_quantity == 0
    ).count()

    # -----------------------------------------
    # FOOD REQUEST STATISTICS
    # -----------------------------------------

    request_query = db.query(FoodRequest).join(
        User,
        FoodRequest.ngo_id == User.id
    ).filter(
        User.is_demo == admin.is_demo
    )

    total_requests = request_query.count()

    open_requests = request_query.filter(
        FoodRequest.status == "open"
    ).count()

    partially_fulfilled_requests = request_query.filter(
        FoodRequest.status == "partially_fulfilled"
    ).count()

    fulfilled_requests = request_query.filter(
        FoodRequest.status == "fulfilled"
    ).count()

    cancelled_requests = request_query.filter(
        FoodRequest.status == "cancelled"
    ).count()

    # -----------------------------------------
    # ALLOCATION STATISTICS
    # -----------------------------------------

    Donor = aliased(User)
    NGO = aliased(User)

    allocation_query = db.query(
        Allocation,
        Donation,
        FoodRequest
    ).join(
        Donation,
        Allocation.donation_id == Donation.id
    ).join(
        FoodRequest,
        Allocation.request_id == FoodRequest.id
    ).join(
        Donor,
        Donation.donor_id == Donor.id
    ).join(
        NGO,
        FoodRequest.ngo_id == NGO.id
    ).filter(
        Donor.is_demo == admin.is_demo,
        NGO.is_demo == admin.is_demo
    )

    total_allocations = allocation_query.with_entities(
        func.count(Allocation.id)
    ).scalar() or 0

    allocation_quantity_rows = allocation_query.with_entities(
        Donation.unit,
        func.sum(Allocation.allocated_quantity)
    ).group_by(
        Donation.unit
    ).all()

    allocated_quantity_by_unit = {
        unit: quantity
        for unit, quantity in allocation_quantity_rows
    }

    return {
        "users": {
            "total": total_users,
            "donors": total_donors,
            "ngos": total_ngos,
            "admins": total_admins
        },
        "donations": {
            "total": total_donations,
            "available": available_donations,
            "expired": expired_donations,
            "depleted": depleted_donations
        },
        "requests": {
            "total": total_requests,
            "open": open_requests,
            "partially_fulfilled": partially_fulfilled_requests,
            "fulfilled": fulfilled_requests,
            "cancelled": cancelled_requests
        },
        "allocations": {
            "total_records": total_allocations,
            "quantity_by_unit": allocated_quantity_by_unit
        }
    }


# =========================================
# 2. VIEW USERS
# =========================================

@router.get("/users")
def get_all_users(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    users = db.query(User).filter(
        User.is_demo == admin.is_demo
    ).order_by(
        User.created_at.desc()
    ).offset(skip).limit(limit).all()

    return [
        {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "created_at": user.created_at
        }
        for user in users
    ]


# =========================================
# 3. VIEW FOOD DONATIONS
# =========================================

@router.get("/donations")
def get_all_donations(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    results = db.query(
        Donation,
        User
    ).join(
        User,
        Donation.donor_id == User.id
    ).filter(
        User.is_demo == admin.is_demo
    ).order_by(
        Donation.created_at.desc()
    ).offset(skip).limit(limit).all()

    return [
        {
            "id": donation.id,
            "donor_id": donor.id,
            "donor_name": donor.name,
            "donor_email": donor.email,
            "food_name": donation.food_name,
            "description": donation.description,
            "quantity": donation.quantity,
            "available_quantity": donation.available_quantity,
            "unit": donation.unit,
            "expiry_time": donation.expiry_time,
            "pickup_location": donation.pickup_location,
            "status": donation.status,
            "created_at": donation.created_at
        }
        for donation, donor in results
    ]


# =========================================
# 4. VIEW NGO FOOD REQUESTS
# =========================================

@router.get("/requests")
def get_all_requests(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    results = db.query(
        FoodRequest,
        User
    ).join(
        User,
        FoodRequest.ngo_id == User.id
    ).filter(
        User.is_demo == admin.is_demo
    ).order_by(
        FoodRequest.created_at.desc()
    ).offset(skip).limit(limit).all()

    return [
        {
            "id": request.id,
            "ngo_id": ngo.id,
            "ngo_name": ngo.name,
            "ngo_email": ngo.email,
            "food_name": request.food_name,
            "description": request.description,
            "quantity": request.quantity,
            "remaining_quantity": request.remaining_quantity,
            "unit": request.unit,
            "required_by": request.required_by,
            "pickup_location": request.pickup_location,
            "status": request.status,
            "created_at": request.created_at
        }
        for request, ngo in results
    ]


# =========================================
# 5. VIEW FOOD ALLOCATIONS
# =========================================

@router.get("/allocations")
def get_all_allocations(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    # Join the User table twice:
    # once for the donor and once for the NGO.
    Donor = aliased(User)
    NGO = aliased(User)

    results = db.query(
        Allocation,
        Donation,
        FoodRequest,
        Donor,
        NGO
    ).join(
        Donation,
        Allocation.donation_id == Donation.id
    ).join(
        FoodRequest,
        Allocation.request_id == FoodRequest.id
    ).join(
        Donor,
        Donation.donor_id == Donor.id
    ).join(
        NGO,
        FoodRequest.ngo_id == NGO.id
    ).filter(
        Donor.is_demo == admin.is_demo,
        NGO.is_demo == admin.is_demo
    ).order_by(
        Allocation.created_at.desc()
    ).offset(skip).limit(limit).all()

    return [
        {
            "id": allocation.id,
            "donation_id": donation.id,
            "request_id": request.id,
            "food_name": donation.food_name,
            "allocated_quantity": allocation.allocated_quantity,
            "unit": donation.unit,
            "donor_id": donor.id,
            "donor_name": donor.name,
            "ngo_id": ngo.id,
            "ngo_name": ngo.name,
            "created_at": allocation.created_at
        }
        for allocation, donation, request, donor, ngo in results
    ]


# =========================================
# 6. RESET INTERACTIVE DEMO WORKSPACE
# =========================================

@router.post("/demo/reset")
def reset_demo_data(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    # Only the dedicated demo administrator can reset demo data.
    if not admin.is_demo:
        raise HTTPException(
            status_code=403,
            detail="Only the demo administrator can reset demo data."
        )

    try:
        # Restore the original demo workspace.
        result = reset_demo_workspace(db)

        # Commit all reset operations together.
        db.commit()

        return result

    except ValueError as error:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail=str(error)
        )

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Unable to reset the demo workspace."
        )