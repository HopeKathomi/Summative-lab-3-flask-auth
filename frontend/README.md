# Workout Tracker — Flask Sessions + React/Vite

A learning project with a Flask REST API and a React/Vite frontend. Authentication uses Flask's signed-cookie sessions (not JWT).

## Project layout

```text
workout-tracker/
├── backend/
│   ├── app.py
│   ├── config.py
│   ├── extensions.py
│   ├── models.py
│   ├── schemas.py
│   ├── seed.py
│   ├── requirements.txt
│   ├── .env.example
│   └── .gitignore
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── .env.example
    └── src/
        ├── main.jsx
        ├── App.jsx
        └── index.css
```

## Requirements

- Python 3.10+
- Node.js 18+
- npm

## 1. Start the backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

Change `SECRET_KEY` in `.env` to a long random value. For example, generate one with:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

Create the database migration and database:

```bash
flask --app app db init
flask --app app db migrate -m "create users and workouts"
flask --app app db upgrade
```

`db init` is only needed once for a new project. The generated `migrations/` directory should be kept in version control.

Run the API:

```bash
flask --app app run --debug
```

The API runs at `http://127.0.0.1:5000`.

Optional sample data (creates two demo users and workouts):

```bash
python seed.py
```

Demo accounts:
- `hope@example.com` / `Password123!`
- `john@example.com` / `Password123!`

Do not use these demo credentials in production.

## 2. Start the React frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.

The frontend uses `credentials: "include"` so the browser sends the Flask session cookie. It first obtains a CSRF token from `/api/csrf-token`, then sends that token in `X-CSRF-Token` for POST, PATCH and DELETE requests.

## API endpoints

| Method | Endpoint | Auth | Purpose |
|---|---|---:|---|
| GET | `/api/health` | No | Health check |
| GET | `/api/csrf-token` | No | Create/read CSRF token |
| POST | `/api/register` | No | Register |
| POST | `/api/login` | No | Log in |
| GET | `/api/check_session` | No | Check current session |
| DELETE | `/api/logout` | Yes | Log out |
| GET | `/api/workouts?page=1&per_page=10` | Yes | Paginated current user's workouts |
| POST | `/api/workouts` | Yes | Create workout |
| PATCH | `/api/workouts/<id>` | Yes | Update owned workout |
| DELETE | `/api/workouts/<id>` | Yes | Delete owned workout |

## Security and learning notes

- Passwords are hashed with Flask-Bcrypt. Plain-text passwords are never stored.
- The session stores the authenticated user's ID. The frontend must not choose the owner ID.
- Every workout query is scoped to `session["user_id"]`, including update and delete.
- Flask's default session is a signed cookie. It is not an encrypted server-side session store; do not put secrets in it.
- CSRF tokens protect cookie-authenticated state-changing requests. The frontend fetches the token and sends it in a custom header.
- CORS is configured for the local Vite origin and credentials. Change the allowed origin for deployment.
- For production, use HTTPS, a strong secret key, secure cookies, a production WSGI server, database backups, rate limiting, and appropriate deployment-specific `SameSite`/CSRF settings.
- This is a teaching starter, not a complete production security review.

## Common commands

```bash
# Backend
flask --app app db migrate -m "describe your change"
flask --app app db upgrade

# Frontend
npm run dev
npm run build
```
