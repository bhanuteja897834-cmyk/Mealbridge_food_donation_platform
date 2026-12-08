from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AllocationResult(BaseModel):
    donation_id: int
    request_id: int
    allocated_quantity: int


class AllocationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    donation_id: int
    request_id: int
    allocated_quantity: int
    created_at: datetime


class AllocationRunResponse(BaseModel):
    message: str
    total_allocated: int
    allocations: list[AllocationResult]

from datetime import datetime
from pydantic import BaseModel


class AllocationHistoryItem(BaseModel):
    id: int
    donation_id: int
    request_id: int
    food_name: str
    allocated_quantity: float
    unit: str
    donor_name: str
    pickup_location: str
    created_at: datetime
