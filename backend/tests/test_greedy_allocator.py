import unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

from app.algorithms.greedy_allocator import greedy_allocate


class TestGreedyAllocator(unittest.TestCase):

    def setUp(self):
        now = datetime.now(timezone.utc)

        self.donation = SimpleNamespace(
            id=1,
            food_name="Rice Meals",
            unit="portions",
            available_quantity=100,
            expiry_time=now + timedelta(hours=2)
        )

        self.request = SimpleNamespace(
            id=1,
            food_name="Rice Meals",
            unit="portions",
            remaining_quantity=60,
            required_by=now + timedelta(hours=4)
        )

    # Test 1: Basic allocation
    def test_basic_allocation(self):
        result = greedy_allocate(
            [self.donation],
            [self.request]
        )

        self.assertEqual(
            result,
            [{
                "donation_id": 1,
                "request_id": 1,
                "allocated_quantity": 60
            }]
        )

    # Test 2: Earlier-expiring donations get priority
    def test_expiry_priority(self):
        now = datetime.now(timezone.utc)

        donation1 = SimpleNamespace(
            id=1,
            food_name="Rice Meals",
            unit="portions",
            available_quantity=50,
            expiry_time=now + timedelta(hours=3)
        )

        donation2 = SimpleNamespace(
            id=2,
            food_name="Rice Meals",
            unit="portions",
            available_quantity=50,
            expiry_time=now + timedelta(hours=1)
        )

        request = SimpleNamespace(
            id=1,
            food_name="Rice Meals",
            unit="portions",
            remaining_quantity=80,
            required_by=now + timedelta(hours=5)
        )

        result = greedy_allocate(
            [donation1, donation2],
            [request]
        )

        self.assertEqual(
            result,
            [
                {
                    "donation_id": 2,
                    "request_id": 1,
                    "allocated_quantity": 50
                },
                {
                    "donation_id": 1,
                    "request_id": 1,
                    "allocated_quantity": 30
                }
            ]
        )

    # Test 3: Different food names must not match
    def test_food_mismatch(self):
        self.request.food_name = "Bread"

        result = greedy_allocate(
            [self.donation],
            [self.request]
        )

        self.assertEqual(result, [])

    # Test 4: Allocation must not exceed available quantity
    def test_allocation_limit(self):
        self.donation.available_quantity = 30

        result = greedy_allocate(
            [self.donation],
            [self.request]
        )

        self.assertEqual(
            result[0]["allocated_quantity"],
            30
        )

    # Test 5: Input quantities must remain unchanged
    def test_original_objects_not_modified(self):
        greedy_allocate(
            [self.donation],
            [self.request]
        )

        self.assertEqual(
            self.donation.available_quantity, 100
        )

        self.assertEqual(
            self.request.remaining_quantity, 60
        )


if __name__ == "__main__":
    unittest.main()