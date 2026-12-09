
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, aliased

from app.db.database import get_db
from app.core.dependencies import require_admin

from app.models.user import User
from app.models.donation import Donation
from app.models.food_request import FoodRequest
from app.models.allocation import Allocation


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

    # User statistics
    total_users = db.query(func.count(User.id)).scalar() or 0

    total_donors = db.query(func.count(User.id)).filter(
        User.role == "donor"
    ).scalar() or 0

    total_ngos = db.query(func.count(User.id)).filter(
        User.role == "ngo"
    ).scalar() or 0

    total_admins = db.query(func.count(User.id)).filter(
        User.role == "admin"
    ).scalar() or 0

    # Donation statistics
    total_donations = db.query(
        func.count(Donation.id)
    ).scalar() or 0

    available_donations = db.query(
        func.count(Donation.id)
    ).filter(
        Donation.available_quantity > 0,
        Donation.expiry_time > now,
        Donation.status == "available"
    ).scalar() or 0

    expired_donations = db.query(
        func.count(Donation.id)
    ).filter(
        Donation.expiry_time <= now
    ).scalar() or 0

    depleted_donations = db.query(
        func.count(Donation.id)
    ).filter(
        Donation.available_quantity == 0
    ).scalar() or 0

    # Food request statistics
    total_requests = db.query(
        func.count(FoodRequest.id)
    ).scalar() or 0

    open_requests = db.query(
        func.count(FoodRequest.id)
    ).filter(
        FoodRequest.status == "open"
    ).scalar() or 0

    partially_fulfilled_requests = db.query(
        func.count(FoodRequest.id)
    ).filter(
        FoodRequest.status == "partially_fulfilled"
    ).scalar() or 0

    fulfilled_requests = db.query(
        func.count(FoodRequest.id)
    ).filter(
        FoodRequest.status == "fulfilled"
    ).scalar() or 0

    cancelled_requests = db.query(
        func.count(FoodRequest.id)
    ).filter(
        FoodRequest.status == "cancelled"
    ).scalar() or 0

    # Allocation statistics
    total_allocations = db.query(
        func.count(Allocation.id)
    ).scalar() or 0

    # Never combine different measurement units.
    allocation_quantity_rows = db.query(
        Donation.unit,
        func.sum(Allocation.allocated_quantity)
    ).join(
        Allocation,
        Allocation.donation_id == Donation.id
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
# 2. VIEW ALL REGISTERED USERS
# =========================================

@router.get("/users")
def get_all_users(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    users = db.query(User).order_by(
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
# 3. VIEW ALL FOOD DONATIONS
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
# 4. VIEW ALL NGO FOOD REQUESTS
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
# 5. VIEW ALL FOOD ALLOCATIONS
# =========================================

@router.get("/allocations")
def get_all_allocations(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin)
):
    # User table is joined twice:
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
