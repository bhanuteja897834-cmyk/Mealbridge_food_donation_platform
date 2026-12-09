# MealBridge – Food Donation and Allocation Platform

MealBridge is a full-stack project I built to connect food donors with NGOs that need food.

The idea behind this project is simple: restaurants, organizations, and other donors may have surplus food, while NGOs have specific food requirements. I wanted to build a platform where both sides could manage this process and where food could be allocated based on its expiry time and the NGO's requirement deadline.

I also wanted to apply DSA concepts to an actual application instead of building another project that only performs basic CRUD operations.

## What the application does

### 1. Donor
- Donors can register and log in.
- Add food donations with quantity, unit, expiry time, and pickup location.
- View their donations and available quantities.
- Update or remove eligible donations.

### 2. NGO
- NGOs can register and log in.
- Create food requests with required quantities and deadlines.
- Browse available donations.
- Run the food allocation algorithm.
- View allocation history and request fulfilment status.

### 3. Admin
- View overall platform statistics.
- View registered users, donations, and NGO requests.
- Monitor allocation records.
- Search and filter records.
- View total allocated quantities grouped by unit.

## Allocation Algorithm

This is one of the main parts of the project.

I implemented a greedy allocation algorithm that prioritizes donations based on their expiry time and NGO requests based on their required-by time.

The algorithm works as follows:

1. Get donations that are available and have not expired.
2. Get active food requests belonging to the NGO running the allocation.
3. Sort donations by expiry time (earliest first).
4. Sort requests by required-by time (earliest first).
5. Check whether the food name and unit match.
6. Allocate the minimum of the donation's available quantity and the request's remaining quantity.
7. Update the quantities and store the allocation records in the database.

For example, when a donation has 50 kg of rice and an NGO requests 30 kg, the algorithm allocates 30 kg and leaves 20 kg available.

Food names and units are compared without considering case or surrounding whitespace.

### Time Complexity

Let:
- D = number of eligible donations.
- R = number of active requests.

Sorting donations takes O(D log D), and sorting requests takes O(R log R).

The algorithm then checks compatible donation-request pairs, which takes O(D × R).

Therefore, the overall time complexity is:

`O(D log D + R log R + D × R)`

### FCFS Comparison

Along with the greedy algorithm, I implemented a First-Come, First-Served (FCFS) allocator as a baseline.

The difference is:

| Greedy | FCFS |
|---|---|
| Prioritizes earliest-expiring donations | Prioritizes oldest donations |
| Prioritizes earliest request deadlines | Prioritizes oldest requests |
| Uses expiry and deadline ordering | Uses creation-time ordering |

I also wrote a benchmarking script to compare both algorithms using generated datasets of 100, 250, and 500 donations and requests.

The script measures average execution time over seven runs and reports allocated quantity, remaining food, and food remaining within the next 24 hours of expiry.

## Technologies Used

| Part | Technology |
|---|---|
| Frontend | React, JavaScript, Vite |
| Styling | CSS |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| ORM | SQLAlchemy |
| Database Driver | Psycopg |
| Authentication | JWT, PyJWT |
| Password Hashing | Argon2, pwdlib |

## Project Structure

```text
Mealbridge_food_donation_platform/
│
├── backend/
│   ├── app/
│   │   ├── algorithms/
│   │   │   ├── greedy_allocator.py
│   │   │   └── fcfs_allocator.py
│   │   ├── api/
│   │   ├── core/
│   │   ├── db/
│   │   ├── models/
│   │   └── schemas/
│   │
│   ├── benchmarks/
│   │   └── benchmark_allocators.py
│   ├── tests/
│   ├── create_admin.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   └── package.json
│
└── README.md
```

## Running the Project Locally

### Requirements

- Python
- Node.js and npm
- PostgreSQL
- Git

### 1. Clone the repository

```bash
git clone https://github.com/bhanuteja897834-cmyk/Mealbridge_food_donation_platform.git

cd Mealbridge_food_donation_platform
```

### 2. Create the database

Create a PostgreSQL database named `mealbridge`.

```sql
CREATE DATABASE mealbridge;
```

### 3. Configure the backend

Create a `.env` file inside the `backend` folder.

```env
DB_USER=postgres
DB_PASSWORD=your_password
DB_HOST=localhost
DB_PORT=5432
DB_NAME=mealbridge

JWT_SECRET_KEY=your_secret_key
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

Use your own PostgreSQL credentials and a strong secret key.

### 4. Install backend dependencies

From the project root:

```powershell
cd backend

python -m venv .venv

.\.venv\Scripts\Activate.ps1

pip install -r requirements.txt

python -m app.db.create_tables
```

### 5. Create an admin account

```powershell
python create_admin.py
```

Follow the prompts to create the admin account.

### 6. Start the backend

```powershell
uvicorn app.main:app --reload
```

Backend: `http://127.0.0.1:8000`

API documentation: `http://127.0.0.1:8000/docs`

### 7. Run the frontend

Open another terminal:

```powershell
cd frontend
```

Create a `.env` file inside the frontend folder:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Then run:

```bash
npm install
npm run dev
```

Frontend: `http://localhost:5173`

## API Endpoints

| Module | Endpoint | Purpose |
|---|---|---|
| Users | `POST /users/register` | User registration |
| Users | `POST /users/login` | User login |
| Users | `GET /users/me` | Get logged-in user |
| Donations | `/donations/` | Manage donations |
| Food Requests | `/food-requests/` | Manage food requests |
| Allocations | `POST /allocations/run` | Run greedy allocation |
| Allocations | `GET /allocations/history` | View allocation history |
| Admin | `GET /admin/dashboard` | Platform statistics |
| Admin | `/admin/users` | View users |
| Admin | `/admin/donations` | View donations |
| Admin | `/admin/requests` | View requests |
| Admin | `/admin/allocations` | View allocations |

The API uses JWT bearer authentication for protected operations. More details about each endpoint are available in the FastAPI Swagger documentation.

## Testing

I added unit tests for the allocation algorithms.

The tests cover:
- Basic allocation.
- Expiry-based prioritization.
- Food-name mismatch.
- Allocation quantity limits.
- Preservation of original input quantities.
- FCFS creation-time prioritization.
- Comparison of total allocated quantities.

Run the tests from the backend folder:

```bash
python -m unittest discover -s tests -v
```

To run the benchmarking script:

```bash
python -m benchmarks.benchmark_allocators
```

## Current Status

The donor, NGO, and admin workflows have been implemented and tested locally. The application currently runs with a local PostgreSQL database.

Deployment and production testing are still remaining.

## Developer

**Bhanu Teja Chilukuri**

GitHub: [bhanuteja897834-cmyk](https://github.com/bhanuteja897834-cmyk)
