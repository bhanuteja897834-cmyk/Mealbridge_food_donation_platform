# MealBridge 🍱

A full-stack food donation platform that connects food donors with NGOs. Donors can share surplus food, NGOs can request what they need, and MealBridge helps allocate available food based on quantity and time constraints.

## 🔗 Live Links

- **Website:** [MealBridge](https://mealbridge-food-donation-platform.vercel.app)
- **API Documentation:** [FastAPI Docs](https://mealbridge-api-ogon.onrender.com/docs)
- **GitHub Repository:** [MealBridge on GitHub](https://github.com/bhanuteja897834-cmyk/Mealbridge_food_donation_platform)

## ✨ Features

- **Donor accounts:** Create and manage food donations with quantity, unit, expiry time, and pickup details.
- **NGO accounts:** Create food requests and track their fulfilment.
- **Food allocation:** Match compatible donations and requests based on food name, unit, available quantity, expiry time, and request deadline.
- **Allocation history:** View allocation records and remaining quantities.
- **Admin dashboard:** View and manage platform users, donations, requests, and allocations.
- **Demo mode:** Explore Donor, NGO, and Admin workflows using data isolated from regular accounts.

## ⚙️ Allocation Logic

MealBridge uses a deterministic greedy algorithm for food allocation:

1. Prioritises donations with the earliest expiry time.
2. Prioritises NGO requests with the earliest required-by time.
3. Matches donations and requests only when the food name and unit are compatible.
4. Allocates the smaller of the available donation quantity and the request's remaining quantity.
5. Saves allocation records and updates quantities in a database transaction.

An FCFS (First-Come, First-Served) allocator is also included as a baseline for comparison.

## 🧰 Tech Stack

| Part | Technologies |
|---|---|
| Frontend | React, JavaScript, Vite, CSS |
| Backend | Python, FastAPI, Pydantic |
| Database | PostgreSQL, SQLAlchemy, Psycopg 3 |
| Authentication | JWT, Argon2 password hashing |
| Deployment | Vercel, Render, Neon PostgreSQL |

## 🚀 Run Locally

### Prerequisites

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

Create a PostgreSQL database named `mealbridge`:

```sql
CREATE DATABASE mealbridge;
```

### 3. Set up the backend

From the project root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Create a `.env` file inside the `backend` folder:

```env
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_HOST=localhost
DB_PORT=5432
DB_NAME=mealbridge

JWT_SECRET_KEY=replace_with_a_long_random_secret
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# Set to true only when using demo accounts locally
DEMO_LOGIN_ENABLED=true
```

Create the database tables:

```powershell
python -m app.db.create_tables
```

To enable the demo accounts and sample data, keep `DEMO_LOGIN_ENABLED=true` and run:

```powershell
python seed_demo.py
```

Start the backend:

```powershell
uvicorn app.main:app --reload
```

The API runs at `http://127.0.0.1:8000`.

### 4. Set up the frontend

Open a second terminal from the project root:

```powershell
cd frontend
```

Create a `.env` file inside the `frontend` folder:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

> Keep both the backend and frontend running while using the local application. Do not commit `.env` files or share secret values.

## 📁 Project Structure

```text
Mealbridge_food_donation_platform/
├── backend/
│   ├── app/
│   │   ├── algorithms/
│   │   ├── api/
│   │   ├── core/
│   │   ├── db/
│   │   ├── models/
│   │   └── schemas/
│   ├── benchmarks/
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── src/
│   └── package.json
└── README.md
```

## 👨‍💻 Author

**Bhanu Teja** · [GitHub](https://github.com/bhanuteja897834-cmyk)
