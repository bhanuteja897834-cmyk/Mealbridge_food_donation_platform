# MealBridge 🍱

**🚀 Live demonstration:** [Open MealBridge](https://mealbridge-food-donation-platform.vercel.app)  
**📘 API documentation:** [FastAPI Swagger UI](https://mealbridge-api-ogon.onrender.com/docs)

MealBridge is a full-stack food donation platform I built to help food donors share surplus food with NGOs. Donors can publish available food, NGOs can submit requests, and the application matches compatible donations with those requests.

I wanted the project to include more than basic create, read, update, and delete operations, so I implemented a constraint-aware greedy allocation algorithm and an FCFS baseline to compare allocation strategies.

## ✨ Features

### 🥫 Donor
- Register and sign in with a donor account.
- Create food donations with quantity, unit, expiry time, and pickup details.
- View, update, and manage donation records.

### 🤝 NGO
- Register and sign in with an NGO account.
- Submit food requests with quantity, unit, required-by time, and pickup details.
- Browse available donations.
- Run the allocation process for active requests.
- Review allocation history and request fulfilment status.

### 🛡️ Administrator
- View platform statistics for users, donations, requests, and allocations.
- Review and search platform records.
- Filter management tables and inspect allocation activity.

### 🎮 Demo mode
- Explore the Donor, NGO, and Admin workflows without creating a regular account.
- Demo actions use a separate workspace from normal user data.
- The demo Admin can reset demo data without changing regular accounts or records.
- Regular registration and login are available separately from demo mode.

## 🧠 Allocation approach

The main allocation process uses a deterministic greedy algorithm. It prioritises food that is closer to expiry while considering the deadlines of NGO requests.

The process is:

1. The backend selects eligible donations with available quantity that have not expired.
2. It selects the logged-in NGO's active requests that still have a remaining quantity and have not passed their required-by time.
3. Donations are sorted by earliest expiry time.
4. Requests are sorted by earliest required-by time.
5. A donation is matched with a request only when the food name and unit match. The comparison ignores letter case and surrounding whitespace.
6. For each compatible pair, the algorithm allocates the smaller of the donation's available quantity and the request's remaining quantity.
7. The backend saves the allocation records and updates the remaining quantities in a database transaction.

For example, if a donation has 50 kg of rice and an NGO requests 30 kg, the allocator assigns 30 kg and leaves 20 kg available.

### ⏱️ Time complexity

Let:
- `D` be the number of eligible donations.
- `R` be the number of active requests.

The main operations are:

- Sorting donations: `O(D log D)`
- Sorting requests: `O(R log R)`
- Checking donation-request pairs: `O(D × R)`

Overall time complexity:

`O(D log D + R log R + D × R)`

### 📊 FCFS baseline and benchmark

I also implemented a First-Come, First-Served (FCFS) allocator as a baseline.

| Greedy allocator | FCFS allocator |
|---|---|
| Processes donations by earliest expiry | Processes donations by creation time |
| Processes requests by earliest required-by time | Processes requests by creation time |

The benchmark script compares both approaches using generated datasets of 100, 250, and 500 donations and requests. It warms up each algorithm, measures execution time over seven runs, and reports average execution time, allocated quantity, remaining food quantity, and food remaining that expires within the next 24 hours.

The FCFS allocator is used for comparison and benchmarking. The NGO allocation API uses the greedy allocator.

## 🧰 Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, JavaScript, Vite |
| Styling | CSS |
| Backend | Python, FastAPI |
| Validation | Pydantic |
| Database | PostgreSQL |
| ORM and driver | SQLAlchemy, Psycopg 3 |
| Authentication | JWT |
| Password hashing | Argon2 with pwdlib |
| Tests | Python `unittest` |
| Frontend hosting | Vercel |
| Backend hosting | Render |
| Database hosting | Neon |

## 📂 Application structure

```text
Mealbridge_food_donation_platform/
├── backend/
│   ├── app/
│   │   ├── algorithms/
│   │   │   ├── greedy_allocator.py
│   │   │   └── fcfs_allocator.py
│   │   ├── api/
│   │   │   ├── users.py
│   │   │   ├── donations.py
│   │   │   ├── food_requests.py
│   │   │   ├── allocations.py
│   │   │   └── admin.py
│   │   ├── core/
│   │   ├── db/
│   │   ├── models/
│   │   └── schemas/
│   ├── benchmarks/
│   ├── tests/
│   ├── create_admin.py
│   ├── seed_demo.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   └── package.json
└── README.md
```

## 💻 Run locally

### 📋 Prerequisites

- Python
- Node.js and npm
- PostgreSQL
- Git

### 1. Clone the repository

```bash
git clone https://github.com/bhanuteja897834-cmyk/Mealbridge_food_donation_platform.git
cd Mealbridge_food_donation_platform
```

### 2. Create the PostgreSQL database

Create a database named `mealbridge`:

```sql
CREATE DATABASE mealbridge;
```

### 3. Configure the backend

Create a `.env` file inside the `backend` directory:

```env
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_HOST=localhost
DB_PORT=5432
DB_NAME=mealbridge

JWT_SECRET_KEY=replace_with_a_long_random_secret
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30

# Optional: enable passwordless demo role selection locally
DEMO_LOGIN_ENABLED=true
```

Use your own PostgreSQL credentials and a strong, private JWT secret. Do not commit the `.env` file or share its values.

### 4. Install backend dependencies and create the tables

From the repository root, run:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m app.db.create_tables
```

To create the demo accounts and sample donations and requests, enable `DEMO_LOGIN_ENABLED=true` in `backend/.env`, then run:

```powershell
python seed_demo.py
```

To create a regular administrator account, run:

```powershell
python create_admin.py
```

Donor and NGO accounts can also be registered through the application.

### 5. Start the backend

From the `backend` directory:

```powershell
uvicorn app.main:app --reload
```

The backend runs at `http://127.0.0.1:8000`.

- API documentation: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/health`
- Database health check: `http://127.0.0.1:8000/db-health`

### 6. Configure and start the frontend

Open a second terminal from the repository root:

```powershell
cd frontend
```

Create a `.env` file inside the `frontend` directory:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Keep both the backend and frontend terminals running while using the application.

## ☁️ Deployment

The production application is deployed with the following setup:

- **Frontend:** Vercel. The project uses the `frontend` directory as its root and reads the backend URL from `VITE_API_URL`.
- **Backend:** Render. The service runs the FastAPI application from the `backend` directory.
- **Database:** Neon PostgreSQL. The backend connects using `DATABASE_URL`.

The backend also uses `FRONTEND_URL` to allow requests from the deployed frontend through CORS. Production secrets and connection strings are configured as environment variables in the hosting services and are not stored in this repository.

## 🔌 Main API routes

| Module | Route | Purpose |
|---|---|---|
| Users | `POST /users/register` | Register a donor or NGO account |
| Users | `POST /users/login` | Sign in and receive a JWT |
| Users | `POST /users/demo` | Start a demo session for a selected role |
| Users | `GET /users/me` | Get the logged-in user's profile |
| Donations | `/donations/` | Create and browse donations |
| Donations | `/donations/{donation_id}` | Retrieve, update, or remove a donation |
| Food requests | `/food-requests/` | Create and browse food requests |
| Allocations | `POST /allocations/run` | Run the greedy allocator for the logged-in NGO |
| Allocations | `GET /allocations/history` | View the logged-in NGO's allocation history |
| Admin | `GET /admin/dashboard` | Get platform statistics |
| Admin | `GET /admin/users` | View registered users |
| Admin | `GET /admin/donations` | View donation records |
| Admin | `GET /admin/requests` | View food requests |
| Admin | `GET /admin/allocations` | View allocation records |
| Demo Admin | `POST /admin/demo/reset` | Reset the isolated demo workspace |

Protected endpoints require a JWT bearer token. Admin routes require an administrator account. The Swagger page linked above lists the available request and response schemas.

## 🧪 Tests and benchmarks

Run the backend unit tests from the `backend` directory with its virtual environment activated:

```bash
python -m unittest discover -s tests -v
```

Run the allocator benchmark:

```bash
python -m benchmarks.benchmark_allocators
```

Build and lint the frontend from the `frontend` directory:

```bash
npm run lint
npm run build
```

## 👨‍💻 Author

**Bhanu Teja Chilukuri**  
[GitHub](https://github.com/bhanuteja897834-cmyk)
