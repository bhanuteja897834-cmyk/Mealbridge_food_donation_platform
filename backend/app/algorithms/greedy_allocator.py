from collections.abc import Sequence

from app.models.donation import Donation
from app.models.food_request import FoodRequest


def greedy_allocate(
    donations: Sequence[Donation],
    requests: Sequence[FoodRequest]
) -> list[dict[str, int]]:

    # Prioritise donations that expire earliest
    sorted_donations = sorted(
        donations,
        key=lambda donation: donation.expiry_time
    )

    # Prioritise NGOs that need food earliest
    sorted_requests = sorted(
        requests,
        key=lambda request: request.required_by
    )

    # Track remaining quantities without modifying database objects
    donation_remaining = {
        donation.id: donation.available_quantity
        for donation in sorted_donations
    }

    request_remaining = {
        request.id: request.remaining_quantity
        for request in sorted_requests
    }

    allocations = []

    # Process donations in expiry order
    for donation in sorted_donations:

        donation_id = donation.id

        if donation_remaining[donation_id] <= 0:
            continue

        # Find compatible NGO requests
        for request in sorted_requests:

            request_id = request.id

            if donation_remaining[donation_id] <= 0:
                break

            if request_remaining[request_id] <= 0:
                continue

            # Match food names and units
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

            # Allocate the maximum possible quantity
            quantity = min(
                donation_remaining[donation_id],
                request_remaining[request_id]
            )

            if quantity <= 0:
                continue

            allocations.append({
                "donation_id": donation_id,
                "request_id": request_id,
                "allocated_quantity": quantity
            })

            # Update temporary remaining quantities
            donation_remaining[donation_id] -= quantity
            request_remaining[request_id] -= quantity

    return allocations