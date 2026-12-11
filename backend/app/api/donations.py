from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.db.database import get_db

from app.models.user import User
from app.models.donation import Donation

from app.schemas.donation import (
    DonationCreate,
    DonationBatchCreate,
    DonationResponse,
    DonationUpdate
)

from app.core.dependencies import get_current_user, require_role


router = APIRouter(
    prefix="/donations",
    tags=["Donations"]
)


# =========================================
# 1. CREATE A DONATION
# =========================================

@router.post("/", response_model=DonationResponse, status_code=201)
def create_donation(
    donation_data: DonationCreate,
    current_user: User = Depends(require_role("donor")),
    db: Session = Depends(get_db)
):
    if donation_data.expiry_time <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=422,
            detail="Expiry time must be in the future"
        )

    # Associate donation with the authenticated donor.
    # Demo donations automatically belong to demo users.
    new_donation = Donation(
        donor_id=current_user.id,
        food_name=donation_data.food_name,
        description=donation_data.description,
        quantity=donation_data.quantity,
        available_quantity=donation_data.quantity,
        unit=donation_data.unit,
        expiry_time=donation_data.expiry_time,
        pickup_location=donation_data.pickup_location,
        status="available"
    )

    try:
        db.add(new_donation)
        db.commit()
        db.refresh(new_donation)

        return new_donation

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not create donation"
        )


# =========================================
# 2. GET AVAILABLE DONATIONS
# =========================================

@router.post("/batch", response_model=list[DonationResponse], status_code=201)
def create_donations_batch(
    donation_data: DonationBatchCreate,
    current_user: User = Depends(require_role("donor")),
    db: Session = Depends(get_db)
):
    if donation_data.expiry_time <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=422,
            detail="Expiry time must be in the future"
        )

    new_donations = [
        Donation(
            donor_id=current_user.id,
            food_name=item.food_name.strip(),
            description=(item.description or "").strip(),
            quantity=item.quantity,
            available_quantity=item.quantity,
            unit=item.unit,
            expiry_time=donation_data.expiry_time,
            pickup_location=donation_data.pickup_location.strip(),
            status="available"
        )
        for item in donation_data.items
    ]

    try:
        db.add_all(new_donations)
        db.commit()

        for donation in new_donations:
            db.refresh(donation)

        return new_donations

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Could not create food donations"
        )


@router.get("/", response_model=list[DonationResponse])
def get_donations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Only donors and NGOs can use this endpoint.
    if current_user.role not in ["donor", "ngo"]:
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to view donations"
        )

    current_time = datetime.now(timezone.utc)

    # Separate normal donations and demo donations.
    query = db.query(Donation).join(
        User,
        Donation.donor_id == User.id
    ).filter(
        User.is_demo == current_user.is_demo,
        Donation.status == "available",
        Donation.available_quantity > 0,
        Donation.expiry_time > current_time
    )

    # Donors see only their own donations.
    # NGOs see donations belonging to their environment.
    if current_user.role == "donor":
        query = query.filter(
            Donation.donor_id == current_user.id
        )

    return query.order_by(
        Donation.expiry_time.asc()
    ).all()


# =========================================
# 3. GET A PARTICULAR DONATION
# =========================================

@router.get("/{donation_id}", response_model=DonationResponse)
def get_donation(
    donation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role not in ["donor", "ngo"]:
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to view donations"
        )

    query = db.query(Donation).join(
        User,
        Donation.donor_id == User.id
    ).filter(
        Donation.id == donation_id,
        User.is_demo == current_user.is_demo
    )

    # Donors can view only their own donations.
    if current_user.role == "donor":
        query = query.filter(
            Donation.donor_id == current_user.id
        )

    donation = query.first()

    if not donation:
        raise HTTPException(
            status_code=404,
            detail="Donation not found"
        )

    return donation


# =========================================
# 4. UPDATE A DONATION
# =========================================

@router.patch("/{donation_id}", response_model=DonationResponse)
def update_donation(
    donation_id: int,
    donation_data: DonationUpdate,
    current_user: User = Depends(require_role("donor")),
    db: Session = Depends(get_db)
):
    # Find donation only within the current user's environment.
    donation = db.query(Donation).join(
        User,
        Donation.donor_id == User.id
    ).filter(
        Donation.id == donation_id,
        User.is_demo == current_user.is_demo
    ).first()

    if not donation:
        raise HTTPException(
            status_code=404,
            detail="Donation not found"
        )

    # Donors can update only their own donations.
    if donation.donor_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You cannot update this donation"
        )

    if donation.status != "available":
        raise HTTPException(
            status_code=400,
            detail="Only available donations can be updated"
        )

    update_data = donation_data.model_dump(exclude_unset=True)

    if not update_data:
        raise HTTPException(
            status_code=400,
            detail="No update data provided"
        )

    required_fields = [
        "food_name",
        "expiry_time",
        "pickup_location"
    ]

    for field in required_fields:
        if field in update_data and update_data[field] is None:
            raise HTTPException(
                status_code=422,
                detail=f"{field} cannot be null"
            )

    if "expiry_time" in update_data:
        if update_data["expiry_time"] <= datetime.now(timezone.utc):
            raise HTTPException(
                status_code=422,
                detail="Expiry time must be in the future"
            )

    for field, value in update_data.items():
        setattr(donation, field, value)

    try:
        db.commit()
        db.refresh(donation)

        return donation

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not update donation"
        )


# =========================================
# 5. REMOVE A DONATION (SOFT DELETE)
# =========================================

@router.delete("/{donation_id}")
def delete_donation(
    donation_id: int,
    current_user: User = Depends(require_role("donor")),
    db: Session = Depends(get_db)
):
    # Find donation only within the current user's environment.
    donation = db.query(Donation).join(
        User,
        Donation.donor_id == User.id
    ).filter(
        Donation.id == donation_id,
        User.is_demo == current_user.is_demo
    ).first()

    if not donation:
        raise HTTPException(
            status_code=404,
            detail="Donation not found"
        )

    # Donors can remove only their own donations.
    if donation.donor_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You cannot delete this donation"
        )

    if donation.status != "available":
        raise HTTPException(
            status_code=400,
            detail="Only available donations can be removed"
        )

    donation.status = "removed"

    try:
        db.commit()

        return {
            "message": "Donation removed successfully"
        }

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not remove donation"
        )