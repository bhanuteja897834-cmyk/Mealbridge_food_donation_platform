import unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

from app.algorithms.fcfs_allocator import first_come_first_served
from app.algorithms.greedy_allocator import greedy_allocate


class TestAllocatorComparison(unittest.TestCase):

    def setUp(self):
        now = datetime.now(timezone.utc)

        # Older donation expires later
        donation_a = SimpleNamespace(
            id=1,
            food_name="Rice Meals",
            unit="portions",
            available_quantity=50,
            created_at=now - timedelta(days=1),
            expiry_time=now + timedelta(hours=48)
        )

        # Newer donation expires sooner
        donation_b = SimpleNamespace(
            id=2,
            food_name="Rice Meals",
            unit="portions",
            available_quantity=50,
            created_at=now - timedelta(hours=1),
            expiry_time=now + timedelta(hours=2)
        )

        request = SimpleNamespace(
            id=1,
            food_name="Rice Meals",
            unit="portions",
            remaining_quantity=50,
            created_at=now - timedelta(hours=12),
            required_by=now + timedelta(hours=24)
        )

        self.donations = [donation_a, donation_b]
        self.requests = [request]

    # FCFS should select the oldest donation
    def test_fcfs_prioritizes_oldest_donation(self):
        result = first_come_first_served(
            self.donations,
            self.requests
        )

        self.assertEqual(result[0]["donation_id"], 1)

    # Greedy should select the earliest-expiring donation
    def test_greedy_prioritizes_expiry(self):
        result = greedy_allocate(
            self.donations,
            self.requests
        )

        self.assertEqual(result[0]["donation_id"], 2)

    # Both should allocate the same total quantity
    def test_total_allocation_is_same(self):
        fcfs_result = first_come_first_served(
            self.donations,
            self.requests
        )

        greedy_result = greedy_allocate(
            self.donations,
            self.requests
        )

        fcfs_total = sum(
            item["allocated_quantity"] for item in fcfs_result
        )

        greedy_total = sum(
            item["allocated_quantity"] for item in greedy_result
        )

        self.assertEqual(fcfs_total, 50)
        self.assertEqual(greedy_total, 50)


if __name__ == "__main__":
    unittest.main()