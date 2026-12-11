from datetime import datetime

from pydantic import (
    BaseModel,
    Field,
    ConfigDict,
    field_validator
)


class FoodRequestCreate(BaseModel):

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

    required_by: datetime

    pickup_location: str = Field(
        min_length=3,
        max_length=255
    )

    @field_validator("required_by")
    @classmethod
    def validate_required_by_timezone(cls, value):
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError(
                "Required time must include a timezone"
            )

        return value


class FoodRequestResponse(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int
    ngo_id: int
    food_name: str
    description: str | None
    quantity: int
    remaining_quantity: int
    unit: str
    required_by: datetime
    pickup_location: str
    status: str
    created_at: datetime

class FoodRequestBatchItem(BaseModel):
    food_name: str = Field(min_length=2, max_length=120)
    description: str | None = None
    quantity: int = Field(gt=0)
    unit: str = Field(default="kg", max_length=30)


class FoodRequestBatchCreate(BaseModel):
    items: list[FoodRequestBatchItem] = Field(min_length=1, max_length=10)
    required_by: datetime
    pickup_location: str = Field(min_length=3, max_length=255)

    @field_validator("required_by")
    @classmethod
    def validate_required_by_timezone(cls, value):
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Required time must include a timezone")
        return value
