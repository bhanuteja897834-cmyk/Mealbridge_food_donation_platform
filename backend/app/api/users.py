from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.user import User

from app.schemas.user import (
    UserCreate,
    UserResponse,
    UserLogin,
    DemoLoginRequest,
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
    # Check whether email already exists.
    existing_user = db.query(User).filter(
        User.email == str(user_data.email).lower()
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    # Create a normal user account.
    new_user = User(
        name=user_data.name,
        email=str(user_data.email).lower(),
        password_hash=hash_password(user_data.password),
        role=user_data.role,
        is_demo=False
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user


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

    # Verify account credentials.
    if not user or not verify_password(
        login_data.password,
        user.password_hash
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password",
            headers={
                "WWW-Authenticate": "Bearer"
            }
        )

    # Generate JWT access token.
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
    # Check whether demo login is enabled.
    if not DEMO_LOGIN_ENABLED:
        raise HTTPException(
            status_code=403,
            detail="Demo login is currently disabled"
        )

    # Get the predefined account for the selected role.
    account = DEMO_ACCOUNTS[login_data.role]

    # Find the dedicated demo account.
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

    # Generate a real JWT token for the demo account.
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