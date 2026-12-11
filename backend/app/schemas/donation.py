from datetime import datetime

from pydantic import (
    BaseModel,
    Field,
    ConfigDict,
    field_validator
)


# Schema for creating a donation
class DonationCreate(BaseModel):

    food_name: str = Field(
        min_length=2,
        max_length=120
    )

    description: str | None = None

    quantity: int = Field(gt=0)

    unit: str = Field(
        default="portions",
        max_length=30
    )

    expiry_time: datetime

    pickup_location: str = Field(
        min_length=3,
        max_length=255
    )

    @field_validator("expiry_time")
    @classmethod
    def validate_expiry_timezone(cls, value):
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError(
                "Expiry time must include a timezone"
            )

        return value


# Schema for returning donation details
class DonationResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int
    donor_id: int
    food_name: str
    description: str | None
    quantity: int
    available_quantity: int
    unit: str
    expiry_time: datetime
    pickup_location: str
    status: str
    created_at: datetime


# Schema for updating a donation
class DonationUpdate(BaseModel):

    food_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=120
    )

    description: str | None = None

    expiry_time: datetime | None = None

    pickup_location: str | None = Field(
        default=None,
        min_length=3,
        max_length=255
    )

    @field_validator("expiry_time")
    @classmethod
    def validate_expiry_timezone(cls, value):
        if value is not None:
            if value.tzinfo is None or value.utcoffset() is None:
                raise ValueError(
                    "Expiry time must include a timezone"
                )

        return value

class DonationBatchItem(BaseModel):
    food_name: str = Field(min_length=2, max_length=120)
    description: str | None = None
    quantity: int = Field(gt=0)
    unit: str = Field(default="kg", max_length=30)


class DonationBatchCreate(BaseModel):
    items: list[DonationBatchItem] = Field(min_length=1, max_length=10)
    expiry_time: datetime
    pickup_location: str = Field(min_length=3, max_length=255)

    @field_validator("expiry_time")
    @classmethod
    def validate_expiry_timezone(cls, value):
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Expiry time must include a timezone")
        return value
