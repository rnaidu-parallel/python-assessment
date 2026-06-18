# TaskFlow

A full-stack project/task manager: a **Django REST Framework** API (`backend/`) and a
**React + TypeScript** single-page app (`frontend/`) that consumes it.

```
agent_ai/
├── backend/     Django 5 + DRF + PostgreSQL  →  http://localhost:8000
├── frontend/    React 19 + Vite + TS + Tailwind + React Query  →  http://localhost:5173
└── README.md    (this file)
```

The frontend talks to the backend over `/api`, proxied by Vite in development so the
browser stays same-origin (no CORS config needed server-side).

---

## Tech stack

| Layer | Stack |
|---|---|
| **Backend** | Python 3.12, Django 5.2, Django REST Framework 3.17, PostgreSQL 14, django-filter, drf-spectacular (Swagger/ReDoc), Faker |
| **Frontend** | React 19, Vite 8, TypeScript, TailwindCSS v4, React Router 7, TanStack Query 5, Axios, Vitest + Testing Library |

---

## Prerequisites

- Python 3.12+ and a running PostgreSQL instance
- Node.js 20+ / npm

---

## Setup & run

Two processes. Start the backend first, then the frontend.

### 1. Backend (`backend/`)

```bash
cd backend
python3.12 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env` (gitignored):

```env
DB_NAME=taskflow
DB_USER=taskflow
DB_PASSWORD=taskflow
DB_HOST=localhost
DB_PORT=5432
DJANGO_SECRET_KEY=change-me
DJANGO_DEBUG=True
```

Create the database, migrate, seed, and run:

```bash
createdb taskflow
psql -d postgres -c "CREATE ROLE taskflow LOGIN PASSWORD 'taskflow' CREATEDB;"
python manage.py migrate
python manage.py seed_data --clear --seed 42   # 50 projects, ~200 tasks
python manage.py runserver                      # http://localhost:8000
```

> Full backend detail (API reference, ORM notes, admin) lives in
> [`backend/README.md`](backend/README.md).

### 2. Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

Open **http://localhost:5173**. The dashboard loads projects from the running backend.

`VITE_API_BASE_URL` overrides the API base (defaults to `/api`, proxied to
`http://localhost:8000` — see `frontend/vite.config.ts`).

---

## What the frontend does

- **Dashboard** — grid of project cards (name, status badge, task count, progress bar).
  **Server-side** status filter (All / 5 statuses) and debounced name search, so results
  are correct across the whole dataset, with **"Load more"** pagination (`useInfiniteQuery`).
  Loading **skeletons**, **error** state with retry, and **empty** state; previous results
  stay visible (dimmed) while a new filter loads.
- **Project detail** — project summary + progress, and a task list whose checkboxes
  toggle `is_complete` with an **optimistic update** (the checkbox and progress bar move
  instantly; the cache rolls back if the request fails; the dashboard stays in sync).
- **Reusable Axios client** (`src/api/client.ts`) — one instance with a request
  interceptor (Bearer token) and a response interceptor that normalizes every failure
  into a typed `ApiError` and clears the token on 401.
- **State** — React Query owns server state; a **Zustand** store (`src/store/auth.ts`,
  persisted) owns the auth token the client reads; ephemeral UI state (filter/search) is local.

### API surface consumed

| Method | Endpoint | Used by |
|---|---|---|
| GET | `/api/projects/` | Dashboard (paginated list) |
| GET | `/api/projects/{id}/` | Project detail |
| GET | `/api/projects/{id}/summary/` | Card + detail progress (`completed/total`) |
| GET | `/api/tasks/?project={id}` | Detail task list |
| PATCH | `/api/tasks/{id}/` | Optimistic `is_complete` toggle |

---

## Testing

```bash
# Backend (17 tests: models, CRUD, filtering, pagination, summary, N+1 guard)
cd backend && source venv/bin/activate && python manage.py test projects

# Frontend (27 tests: API client, optimistic mutation, Dashboard, components)
cd frontend && npm test
```

Frontend also has `npm run test:watch` and `npm run test:coverage`.

---

## Project structure

```
backend/
├── taskflow/                 project config (settings, urls, wsgi/asgi)
├── projects/                 the app: models, serializers, views, filters, admin, tests
│   └── management/commands/seed_data.py
└── ORM_NOTES.md

frontend/
├── src/
│   ├── api/                  client.ts (Axios), projects.ts, tasks.ts, queries.ts
│   ├── components/           Layout, ProjectCard, TaskItem, StatusBadge, ProgressBar, Skeleton, StateViews
│   ├── pages/                Dashboard, ProjectDetail, NotFound
│   ├── types/                project.ts (Project, Task, ProjectSummary, Paginated<T>)
│   └── test/                 setup, render helpers, fixtures
├── docs/prompts/modal.md     reusable-Modal generation prompt
└── vite.config.ts            alias + dev API proxy + Vitest config
```

---

## Deliberate simplifications

- **No auth yet.** The backend is open (`AllowAny`); the frontend's Bearer-token
  interceptor is wired and reads from the persisted Zustand auth store, but nothing sets a
  token until a sign-in flow is added. The token lives in `localStorage` for the demo (a
  real app would prefer httpOnly cookies).
- **Pagination is "Load more"** rather than numbered pages — simplest UX that still loads
  the full dataset on demand. Filtering and search are applied server-side.
