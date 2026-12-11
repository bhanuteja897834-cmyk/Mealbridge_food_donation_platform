
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.db.database import get_db
from app.models.user import User

from app.schemas.user import (
    UserCreate,
    UserResponse,
    UserLogin,
    DemoLoginRequest,
    PasswordChangeRequest,
    TokenResponse
)

from app.core.security import (
    hash_password,
    verify_password,
    create_access_token
)

from app.core.dependencies import get_current_user
from app.core.demo import DEMO_LOGIN_ENABLED, DEMO_ACCOUNTS


router = APIRouter(
    prefix="/users",
    tags=["Users"]
)


# =========================================
# 1. REGISTER A NEW USER
# =========================================

@router.post(
    "/register",
    response_model=UserResponse,
    status_code=201
)
def register_user(
    user_data: UserCreate,
    db: Session = Depends(get_db)
):
    existing_user = db.query(User).filter(
        User.email == str(user_data.email).lower()
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    new_user = User(
        name=user_data.name,
        email=str(user_data.email).lower(),
        password_hash=hash_password(user_data.password),
        role=user_data.role,
        is_demo=False
    )

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)

        return new_user

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Registration failed"
        )


# =========================================
# 2. NORMAL USER LOGIN
# =========================================

@router.post(
    "/login",
    response_model=TokenResponse
)
def login_user(
    login_data: UserLogin,
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(
        User.email == str(login_data.email).lower()
    ).first()

    if not user or not verify_password(
        login_data.password,
        user.password_hash
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"}
        )

    access_token = create_access_token(
        user_id=user.id,
        role=user.role
    )

    return {
        "access_token": access_token,
        "token_type": "bearer"
    }


# =========================================
# 3. PASSWORDLESS DEMO LOGIN
# =========================================

@router.post(
    "/demo",
    response_model=TokenResponse
)
def demo_login(
    login_data: DemoLoginRequest,
    db: Session = Depends(get_db)
):
    if not DEMO_LOGIN_ENABLED:
        raise HTTPException(
            status_code=403,
            detail="Demo login is currently disabled"
        )

    account = DEMO_ACCOUNTS[login_data.role]

    user = db.query(User).filter(
        User.email == account["email"],
        User.role == login_data.role,
        User.is_demo.is_(True)
    ).first()

    if not user:
        raise HTTPException(
            status_code=503,
            detail=(
                "Demo account is not initialized. "
                "Please run the demo setup script."
            )
        )

    access_token = create_access_token(
        user_id=user.id,
        role=user.role
    )

    return {
        "access_token": access_token,
        "token_type": "bearer"
    }


# =========================================
# 4. GET CURRENTLY LOGGED-IN USER
# =========================================

@router.get(
    "/me",
    response_model=UserResponse
)
def get_my_profile(
    current_user: User = Depends(get_current_user)
):
    return current_user


# =========================================
# 5. CHANGE PASSWORD
# =========================================

@router.post("/change-password")
def change_password(
    password_data: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Shared demo accounts cannot change passwords.
    if current_user.is_demo:
        raise HTTPException(
            status_code=403,
            detail="Password changes are disabled for demo accounts"
        )

    # Verify current password.
    if not verify_password(
        password_data.current_password,
        current_user.password_hash
    ):
        raise HTTPException(
            status_code=400,
            detail="Current password is incorrect"
        )

    # Prevent setting the same password again.
    if verify_password(
        password_data.new_password,
        current_user.password_hash
    ):
        raise HTTPException(
            status_code=400,
            detail="New password must be different from current password"
        )

    try:
        current_user.password_hash = hash_password(
            password_data.new_password
        )

        db.commit()

        return {
            "message": "Password changed successfully"
        }

    except SQLAlchemyError:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Could not change password. Please try again."
        )
