from datetime import datetime

from sqlalchemy import (
    String,
    Integer,
    Text,
    DateTime,
    ForeignKey,
    CheckConstraint,
    func
)

from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class FoodRequest(Base):
    __tablename__ = "food_requests"

    __table_args__ = (
        CheckConstraint(
            "quantity > 0",
            name="check_request_quantity"
        ),
        CheckConstraint(
            "remaining_quantity >= 0 "
            "AND remaining_quantity <= quantity",
            name="check_remaining_request_quantity"
        ),
        CheckConstraint(
            "status IN ('open', 'partially_fulfilled', "
            "'fulfilled', 'cancelled')",
            name="check_request_status"
        ),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    ngo_id: Mapped[int] = mapped_column(
        ForeignKey("users.id"),
        nullable=False
    )

    food_name: Mapped[str] = mapped_column(
        String(120),
        nullable=False
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    quantity: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    remaining_quantity: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    unit: Mapped[str] = mapped_column(
        String(30),
        default="portions",
        nullable=False
    )

    required_by: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False
    )

    pickup_location: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    status: Mapped[str] = mapped_column(
        String(25),
        default="open",
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )