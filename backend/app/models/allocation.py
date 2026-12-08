from datetime import datetime

from sqlalchemy import (
    Integer,
    DateTime,
    ForeignKey,
    CheckConstraint,
    func
)

from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class Allocation(Base):
    __tablename__ = "allocations"

    __table_args__ = (
        CheckConstraint(
            "allocated_quantity > 0",
            name="check_positive_allocation"
        ),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    donation_id: Mapped[int] = mapped_column(
        ForeignKey("donations.id"),
        nullable=False
    )

    request_id: Mapped[int] = mapped_column(
        ForeignKey("food_requests.id"),
        nullable=False
    )

    allocated_quantity: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )