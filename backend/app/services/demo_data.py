from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.models.user import User
from app.models.donation import Donation
from app.models.food_request import FoodRequest
from app.models.allocation import Allocation

from app.core.demo import DEMO_ACCOUNTS, DEMO_LOGIN_ENABLED


def reset_demo_workspace(db: Session):
    """
    Restore the demo workspace to its original sample data.

    Demo accounts are preserved.
    Normal users and their records are never modified.
    The caller is responsible for committing or rolling back.
    """

    if not DEMO_LOGIN_ENABLED:
        raise ValueError("Demo mode is disabled.")

    # 1. Verify all dedicated demo accounts.
    demo_users = {}

    for role, account in DEMO_ACCOUNTS.items():
        user = db.query(User).filter(
            User.email == account["email"]
        ).first()

        if (
            user is None
            or user.role != role
            or not user.is_demo
        ):
            raise ValueError(
                f"The dedicated {role} demo account is missing "
                "or incorrectly configured."
            )

        demo_users[role] = user

    donor = demo_users["donor"]
    ngo = demo_users["ngo"]

    # 2. Find existing records owned by demo accounts.
    donation_ids = [
        row[0]
        for row in db.query(Donation.id).filter(
            Donation.donor_id == donor.id
        ).all()
    ]

    request_ids = [
        row[0]
        for row in db.query(FoodRequest.id).filter(
            FoodRequest.ngo_id == ngo.id
        ).all()
    ]

    # 3. Delete allocations referencing demo records first.
    allocation_filters = []

    if donation_ids:
        allocation_filters.append(
            Allocation.donation_id.in_(donation_ids)
        )

    if request_ids:
        allocation_filters.append(
            Allocation.request_id.in_(request_ids)
        )

    if allocation_filters:
        from sqlalchemy import or_

        db.query(Allocation).filter(
            or_(*allocation_filters)
        ).delete(synchronize_session=False)

    # 4. Delete only the demo donor's donations.
    if donation_ids:
        db.query(Donation).filter(
            Donation.id.in_(donation_ids)
        ).delete(synchronize_session=False)

    # 5. Delete only the demo NGO's requests.
    if request_ids:
        db.query(FoodRequest).filter(
            FoodRequest.id.in_(request_ids)
        ).delete(synchronize_session=False)

    # 6. Create fresh sample data.
    now = datetime.now(timezone.utc)

    donation_samples = [
        Donation(
            donor_id=donor.id,
            food_name="Rice",
            description="Freshly packed rice for distribution.",
            quantity=100,
            available_quantity=100,
            unit="kg",
            expiry_time=now + timedelta(hours=36),
            pickup_location="Demo Food Center",
            status="available"
        ),
        Donation(
            donor_id=donor.id,
            food_name="Vegetable Boxes",
            description="Fresh seasonal vegetables.",
            quantity=40,
            available_quantity=40,
            unit="boxes",
            expiry_time=now + timedelta(hours=10),
            pickup_location="Demo Food Center",
            status="available"
        ),
        Donation(
            donor_id=donor.id,
            food_name="Prepared Rice Meals",
            description="Freshly prepared meals for distribution.",
            quantity=120,
            available_quantity=120,
            unit="portions",
            expiry_time=now + timedelta(hours=8),
            pickup_location="Demo Community Kitchen",
            status="available"
        )
    ]

    request_samples = [
        FoodRequest(
            ngo_id=ngo.id,
            food_name="Rice",
            description="Rice required for community distribution.",
            quantity=60,
            remaining_quantity=60,
            unit="kg",
            required_by=now + timedelta(hours=24),
            pickup_location="Demo NGO Center",
            status="open"
        ),
        FoodRequest(
            ngo_id=ngo.id,
            food_name="Vegetable Boxes",
            description="Vegetables needed for community meals.",
            quantity=25,
            remaining_quantity=25,
            unit="boxes",
            required_by=now + timedelta(hours=12),
            pickup_location="Demo NGO Center",
            status="open"
        ),
        FoodRequest(
            ngo_id=ngo.id,
            food_name="Prepared Rice Meals",
            description="Meals required for community distribution.",
            quantity=80,
            remaining_quantity=80,
            unit="portions",
            required_by=now + timedelta(hours=6),
            pickup_location="Demo NGO Center",
            status="open"
        )
    ]

    db.add_all(donation_samples)
    db.add_all(request_samples)
    db.flush()

    return {
        "message": "Demo workspace reset successfully.",
        "donations_created": len(donation_samples),
        "requests_created": len(request_samples),
        "allocations_removed": True
    }