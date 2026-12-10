from datetime import datetime, timedelta, timezone
import secrets

from app.db.database import SessionLocal
from app.models.user import User
from app.models.donation import Donation
from app.models.food_request import FoodRequest
from app.core.security import hash_password
from app.core.demo import DEMO_LOGIN_ENABLED, DEMO_ACCOUNTS


def seed_demo_data():
    if not DEMO_LOGIN_ENABLED:
        raise RuntimeError(
            "Demo login is disabled. Enable DEMO_LOGIN_ENABLED in .env"
        )

    db = SessionLocal()

    try:
        print("\n========== MealBridge Demo Setup ==========\n")

        demo_users = {}

        # 1. Create or verify the three demo accounts
        for role, account in DEMO_ACCOUNTS.items():

            user = db.query(User).filter(
                User.email == account["email"]
            ).first()

            if user:
                if not user.is_demo or user.role != role:
                    raise RuntimeError(
                        f"Email conflict for {account['email']}. "
                        "Refusing to modify a normal account."
                    )

                print(f"{role.title()} demo account already exists.")

            else:
                user = User(
                    name=account["name"],
                    email=account["email"],
                    password_hash=hash_password(
                        secrets.token_urlsafe(32)
                    ),
                    role=role,
                    is_demo=True
                )

                db.add(user)
                print(f"Created {role} demo account.")

            demo_users[role] = user

        db.flush()

        donor = demo_users["donor"]
        ngo = demo_users["ngo"]

        now = datetime.now(timezone.utc)

        # 2. Initial demo donations
        donations = [
            {
                "food_name": "Rice",
                "description": "Freshly packed rice for distribution.",
                "quantity": 100,
                "unit": "kg",
                "expiry_time": now + timedelta(hours=36),
                "pickup_location": "Demo Food Center"
            },
            {
                "food_name": "Vegetable Boxes",
                "description": "Fresh seasonal vegetables.",
                "quantity": 40,
                "unit": "boxes",
                "expiry_time": now + timedelta(hours=10),
                "pickup_location": "Demo Food Center"
            },
            {
                "food_name": "Prepared Rice Meals",
                "description": "Freshly prepared meals for distribution.",
                "quantity": 120,
                "unit": "portions",
                "expiry_time": now + timedelta(hours=8),
                "pickup_location": "Demo Community Kitchen"
            }
        ]

        for item in donations:
            existing = db.query(Donation).filter(
                Donation.donor_id == donor.id,
                Donation.food_name == item["food_name"],
                Donation.pickup_location == item["pickup_location"]
            ).first()

            if not existing:
                db.add(Donation(
                    donor_id=donor.id,
                    available_quantity=item["quantity"],
                    status="available",
                    **item
                ))

        # 3. Initial NGO food requests
        requests = [
            {
                "food_name": "Rice",
                "description": "Rice required for community distribution.",
                "quantity": 60,
                "unit": "kg",
                "required_by": now + timedelta(hours=24),
                "pickup_location": "Demo NGO Center"
            },
            {
                "food_name": "Vegetable Boxes",
                "description": "Vegetables needed for community meals.",
                "quantity": 25,
                "unit": "boxes",
                "required_by": now + timedelta(hours=12),
                "pickup_location": "Demo NGO Center"
            },
            {
                "food_name": "Prepared Rice Meals",
                "description": "Meals required for community distribution.",
                "quantity": 80,
                "unit": "portions",
                "required_by": now + timedelta(hours=6),
                "pickup_location": "Demo NGO Center"
            }
        ]

        for item in requests:
            existing = db.query(FoodRequest).filter(
                FoodRequest.ngo_id == ngo.id,
                FoodRequest.food_name == item["food_name"],
                FoodRequest.pickup_location == item["pickup_location"]
            ).first()

            if not existing:
                db.add(FoodRequest(
                    ngo_id=ngo.id,
                    remaining_quantity=item["quantity"],
                    status="open",
                    **item
                ))

        db.commit()

        print("\nDemo setup completed successfully!")
        print(f"Donor: {donor.email}")
        print(f"NGO: {ngo.email}")
        print(f"Admin: {demo_users['admin'].email}")
        print("\nSample donations and food requests are ready.")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    seed_demo_data()