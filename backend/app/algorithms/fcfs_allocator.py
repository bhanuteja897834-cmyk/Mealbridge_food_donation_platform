from collections.abc import Sequence

from app.models.donation import Donation
from app.models.food_request import FoodRequest


def first_come_first_served(
    donations: Sequence[Donation],
    requests: Sequence[FoodRequest]
) -> list[dict[str, int]]:

    # Process donations in creation order
    sorted_donations = sorted(
        donations,
        key=lambda donation: (donation.created_at, donation.id)
    )

    # Process NGO requests in creation order
    sorted_requests = sorted(
        requests,
        key=lambda request: (request.created_at, request.id)
    )

    # Maintain temporary quantities
    donation_remaining = {
        donation.id: donation.available_quantity
        for donation in sorted_donations
    }

    request_remaining = {
        request.id: request.remaining_quantity
        for request in sorted_requests
    }

    allocations = []

    for donation in sorted_donations:

        for request in sorted_requests:

            if donation_remaining[donation.id] <= 0:
                break

            if request_remaining[request.id] <= 0:
                continue

            # Check food and unit compatibility
            same_food = (
                donation.food_name.strip().casefold()
                == request.food_name.strip().casefold()
            )

            same_unit = (
                donation.unit.strip().casefold()
                == request.unit.strip().casefold()
            )

            if not same_food or not same_unit:
                continue

            # Allocate available quantity
            quantity = min(
                donation_remaining[donation.id],
                request_remaining[request.id]
            )

            allocations.append({
                "donation_id": donation.id,
                "request_id": request.id,
                "allocated_quantity": quantity
            })

            donation_remaining[donation.id] -= quantity
            request_remaining[request.id] -= quantity

    return allocations