
from getpass import getpass

from sqlalchemy.exc import IntegrityError

from app.db.database import SessionLocal
from app.models.user import User
from app.core.security import hash_password


def create_admin():
    db = SessionLocal()

    try:
        print("\n========== MealBridge Admin Setup ==========\n")

        name = input("Admin full name: ").strip()
        email = input("Admin email: ").strip().lower()

        if len(name) < 2 or len(name) > 100:
            print("Name must contain between 2 and 100 characters.")
            return

        if not email or "@" not in email:
            print("Please enter a valid email address.")
            return

        # Check whether the email already exists
        existing_user = db.query(User).filter(
            User.email == email
        ).first()

        if existing_user:
            if existing_user.role == "admin":
                print("An admin account with this email already exists.")
            else:
                print(
                    f"This email is already registered "
                    f"as a {existing_user.role} account."
                )

            return

        # Secure password input (not displayed in terminal)
        password = getpass("Admin password: ")
        confirm_password = getpass("Confirm password: ")

        if not 8 <= len(password) <= 128:
            print("Password must contain 8 to 128 characters.")
            return

        if password != confirm_password:
            print("Passwords do not match.")
            return

        # Create admin account
        admin = User(
            name=name,
            email=email,
            password_hash=hash_password(password),
            role="admin"
        )

        db.add(admin)
        db.commit()
        db.refresh(admin)

        print("\nAdmin account created successfully!")
        print(f"Admin ID: {admin.id}")
        print(f"Name: {admin.name}")
        print(f"Email: {admin.email}")
        print(f"Role: {admin.role}")

    except IntegrityError:
        db.rollback()
        print("Account creation failed: email may already exist.")

    except Exception as error:
        db.rollback()
        print(f"An error occurred: {error}")

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
