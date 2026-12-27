# Shipshape — Release Checklist

A responsive single-page release tracker built with React, FastAPI, Strawberry GraphQL, SQLAlchemy, and PostgreSQL. It supports release CRUD, a shared ten-step checklist, computed release status, Docker-based local development, automated tests, and a Locust load-test scenario.

## Features

- List, search, create, and delete releases.
- Check/uncheck ten standard release steps.
- Edit additional release information.
- Automatically compute status: `planned` (zero steps), `ongoing` (some steps), and `done` (all ten steps).
- Responsive dashboard with release statistics and progress indicators.
- GraphQL API, PostgreSQL persistence, Docker Compose, pytest tests, and Locust script.

## Architecture and design decisions

- **React + Vite:** lightweight SPA with a fast development/build workflow.
- **Apollo Client:** GraphQL is the only application API layer used by the frontend.
- **FastAPI + Strawberry:** typed GraphQL schema hosted at `/graphql`; `/health` is a minimal operational health probe.
- **PostgreSQL + SQLAlchemy:** durable relational persistence. `completed_steps` is JSON/JSONB-compatible because the checklist is fixed and identical for every release; no separate step table is necessary.
- **Computed status:** status is derived from completed step IDs on every GraphQL read/write response. It is not stored, preventing stale status values.
- **Stable step IDs:** the ten checklist IDs are application constants. Their order is defined centrally in `backend/app/checklist.py`.
- **No authentication:** intentionally omitted because the assignment specifies a single-user, non-multi-user application.
- **Connection pooling:** SQLAlchemy engine uses pre-ping, a pool size of 10, and overflow of 20 as a practical starting point. These values should be tuned to the selected database plan and load-test evidence.
- **Deployment split:** deploy the API container to Render (or another Docker host), PostgreSQL to Neon or Render Postgres, and the static Vite build to Vercel/Netlify. Configure `VITE_GRAPHQL_URL` to the public API GraphQL URL and `CORS_ORIGINS` to the deployed frontend origin.

## Repository structure

```text
release-checklist/
├── backend/
│   ├── app/                 # FastAPI, SQLAlchemy models, Strawberry schema
│   ├── tests/               # pytest tests
│   ├── Dockerfile
│   ├── requirements.txt
│   └── pytest.ini
├── frontend/
│   ├── src/                 # React SPA and styles
│   ├── index.html
│   └── package.json
├── docker-compose.yaml
├── locustfile.py
└── README.md
```

## Run locally with Docker

Requirements: Docker Desktop or Docker Engine with the Compose plugin.

```bash
docker compose up --build
```

Open:

- UI: http://localhost:5173
- GraphQL IDE: http://localhost:8000/graphql
- Health check: http://localhost:8000/health

Stop the stack:

```bash
docker compose down
```

Remove the local database volume (destructive):

```bash
docker compose down -v
```

## Run without Docker

### Backend

```bash
cd backend
python -m venv .venv
# macOS/Linux: source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Set `DATABASE_URL` to a running PostgreSQL database, then:

```bash
uvicorn app.main:app --reload --port 8000
```

### Frontend

In a second terminal:

```bash
cd frontend
npm install
# Optional: set VITE_GRAPHQL_URL=http://localhost:8000/graphql
npm run dev
```

## GraphQL API

All application operations use `POST /graphql` with a GraphQL query or mutation. The GraphQL schema is self-documenting and can be explored in the GraphQL IDE.

### Queries

```graphql
query {
  releases {
    id name date additionalInfo completedSteps status createdAt updatedAt
  }
  checklistSteps { id label }
}
```

```graphql
query ($id: ID!) {
  release(id: $id) { id name date additionalInfo completedSteps status }
}
```

### Mutations

Create:

```graphql
mutation ($input: CreateReleaseInput!) {
  createRelease(input: $input) { id name date status }
}
```

Example variables:

```json
{"input":{"name":"v2.4.0","date":"2026-12-31T12:00:00Z","additionalInfo":"Release notes and rollout links"}}
```

Update name, due date, or additional information:

```graphql
mutation ($id: ID!, $input: UpdateReleaseInput!) {
  updateRelease(id: $id, input: $input) { id name date additionalInfo status }
}
```

Toggle a checklist step:

```graphql
mutation ($id: ID!, $stepId: String!, $completed: Boolean!) {
  setStep(id: $id, stepId: $stepId, completed: $completed) { id completedSteps status }
}
```

Delete:

```graphql
mutation ($id: ID!) { deleteRelease(id: $id) }
```

### HTTP endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/graphql` | GraphQL queries and mutations for releases and checklist steps |
| GET | `/graphql` | GraphQL IDE / schema exploration (development) |
| GET | `/health` | Lightweight service health check |

## Database schema

One table is required; checklist definitions are application constants.

### `releases`

| Column | PostgreSQL type | Constraints / purpose |
|---|---|---|
| `id` | UUID | Primary key; generated UUID |
| `name` | VARCHAR(160) | Required release name |
| `date` | TIMESTAMPTZ | Required due date |
| `additional_info` | TEXT | Nullable notes/context |
| `completed_steps` | JSONB-compatible JSON | Required array of completed stable step IDs; defaults to `[]` |
| `created_at` | TIMESTAMPTZ | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | Last update timestamp |

Status is not persisted. It is computed from `completed_steps` and the canonical checklist in `backend/app/checklist.py`.

## Automated tests

```bash
cd backend
pip install -r requirements.txt
pytest -q
```

The tests cover the planned/ongoing/done status transitions and the GraphQL checklist query. With Docker running, use `docker compose exec api pytest -q`. For a production submission, add integration tests for create/update/toggle/delete against an isolated test database before release.

## Load / stress testing with Locust

Install Locust in a separate environment:

```bash
pip install locust
```

Start the API and run a staged concurrency test:

```bash
locust -f locustfile.py --host http://localhost:8000
```

Open http://localhost:8089. Run staged tests (for example 10, 25, 50, 100, 150, 200 users) with a consistent spawn rate and duration. Record the actual request rate, median/p95 latency, failure percentage, and observed breaking point for both baseline and optimized builds. Do not claim a capacity number without a repeatable run and saved Locust report.

Suggested optimization experiment sequence:

1. Capture a baseline with current pool settings and no code changes.
2. Inspect slow GraphQL operations and database pool wait/timeout behavior.
3. Add or verify database indexes for real filter/order patterns; avoid N+1 query patterns as the schema grows.
4. Tune worker count and SQLAlchemy pool limits to the database's connection cap (do not simply maximize both).
5. Re-run the same load profile and compare p95 latency and failure rate.
6. Consider caching read-heavy checklist metadata and list responses only if measurements justify it; invalidate cache on every mutation.

## Deployment checklist

1. Provision managed PostgreSQL (Neon or Render Postgres) and copy its connection URL.
2. Deploy `backend/` as a Docker web service using `backend/Dockerfile` (Render can use the repository root and Dockerfile path `backend/Dockerfile`). Set `DATABASE_URL` and `CORS_ORIGINS`.
3. Verify `https://YOUR-API/health` and `https://YOUR-API/graphql`.
4. Deploy `frontend/` as a Vercel or Netlify Vite project. Set `VITE_GRAPHQL_URL=https://YOUR-API/graphql` and build command `npm run build`, output directory `dist`.
5. Add the exact frontend origin to backend `CORS_ORIGINS`, redeploy the API, and verify create/check/uncheck/edit/delete against the public URLs.
6. Run Locust against the deployed API at controlled rates; avoid load testing a small free-tier database without checking provider limits.
7. Record a 2–5 minute demo showing the deployed UI, browser GraphQL calls, actual baseline failure point, optimization explanation, and final measured capacity. Include your face and narrate in English as the assignment requests.

## Known scope / follow-ups

- No login or user management by design.
- The checklist is shared across releases and changes require a code update.
- The current ORM bootstrap creates the table automatically at startup. For a longer-lived production service, replace `create_all` with versioned Alembic migrations.
- The API uses synchronous SQLAlchemy sessions; concurrency is bounded by the database pool and server worker configuration. Benchmark before changing to async database access.
- The UI currently reports mutation failures using a browser alert for the checklist and notes actions; a polished production version could add inline toast notifications.
