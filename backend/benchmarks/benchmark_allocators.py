from datetime import datetime, timedelta, timezone
from statistics import mean
from time import perf_counter
from types import SimpleNamespace

from app.algorithms.fcfs_allocator import first_come_first_served
from app.algorithms.greedy_allocator import greedy_allocate


# Generate realistic matching donations and requests
def generate_data(size):
    now = datetime.now(timezone.utc)

    donations = []
    requests = []

    for i in range(size):

        donations.append(
            SimpleNamespace(
                id=i + 1,
                food_name="Rice Meals",
                unit="portions",
                available_quantity=10,
                created_at=now - timedelta(minutes=size - i),
                expiry_time=now + timedelta(hours=size - i)
            )
        )

        requests.append(
            SimpleNamespace(
                id=i + 1,
                food_name="Rice Meals",
                unit="portions",
                remaining_quantity=5,
                created_at=now - timedelta(minutes=size - i),
                required_by=now + timedelta(hours=i + 1)
            )
        )

    return donations, requests, now


# Calculate allocation statistics
def calculate_metrics(donations, result, now):

    allocated_by_donation = {}

    for item in result:
        donation_id = item["donation_id"]

        allocated_by_donation[donation_id] = (
            allocated_by_donation.get(donation_id, 0)
            + item["allocated_quantity"]
        )

    total_allocated = sum(
        item["allocated_quantity"]
        for item in result
    )

    total_remaining = sum(
        donation.available_quantity
        - allocated_by_donation.get(donation.id, 0)
        for donation in donations
    )

    urgent_remaining = sum(
        donation.available_quantity
        - allocated_by_donation.get(donation.id, 0)
        for donation in donations
        if donation.expiry_time <= now + timedelta(hours=24)
    )

    return total_allocated, total_remaining, urgent_remaining


# Measure average execution time
def measure_time(algorithm, donations, requests, runs=7):

    # Warm-up
    algorithm(donations, requests)

    times = []

    for _ in range(runs):

        start = perf_counter()

        algorithm(donations, requests)

        end = perf_counter()

        times.append((end - start) * 1000)

    return mean(times)


# Run comparison
def run_benchmark():

    algorithms = {
        "FCFS": first_come_first_served,
        "Greedy": greedy_allocate
    }

    print("\n===== MealBridge Algorithm Benchmark =====")

    for size in [100, 250, 500]:

        donations, requests, now = generate_data(size)

        print(f"\nDataset: {size} donations, {size} requests")

        for name, algorithm in algorithms.items():

            result = algorithm(donations, requests)

            allocated, remaining, urgent = calculate_metrics(
                donations,
                result,
                now
            )

            execution_time = measure_time(
                algorithm,
                donations,
                requests
            )

            print(f"\n{name}")
            print("Total allocated:", allocated)
            print("Total food remaining:", remaining)
            print("Urgent food remaining:", urgent)
            print(f"Average execution time: {execution_time:.3f} ms")


if __name__ == "__main__":
    run_benchmark()