# TaskFlow

A Django 5 + Django REST Framework API for managing **Projects** and their **Tasks**, backed by PostgreSQL. Built as a Python assessment.

## Features

- **Models**: `Project` and `Task` (FK to project), with `TextChoices` enums for status/priority.
- **Full CRUD REST API** via DRF `ModelViewSet` + `DefaultRouter`.
- **Filtering** on tasks by `project`, `priority`, and `is_complete` (django-filter).
- **Custom action**: `GET /api/projects/{id}/summary/` → project name, total task count, completed task count (single aggregate query).
- **Pagination** (page size 20) and **ordering** on list endpoints.
- **Swagger / OpenAPI 3** docs via drf-spectacular.
- **Django Admin** with meaningful `list_display`, filters, search, and inlines.
- **Seed command** generating 50 realistic projects + 200 tasks (Faker, weighted distributions, deterministic).
- **Test suite** (17 tests) covering models, CRUD, filtering, pagination, the summary action, and an N+1 regression guard.

## Tech stack

| | |
|---|---|
| Language | Python 3.12+ |
| Framework | Django 5.2, Django REST Framework 3.17 |
| Database | PostgreSQL 14 |
| Docs | drf-spectacular (Swagger UI + ReDoc) |
| Filtering | django-filter |
| Seeding | Faker |

## Project layout

```
taskflow/            # project config (settings, root urls, wsgi/asgi)
projects/            # the single app
├── models.py        # Project, Task
├── serializers.py   # ProjectSerializer, TaskSerializer, ProjectSummarySerializer
├── views.py         # ProjectViewSet (+ summary action), TaskViewSet
├── filters.py       # TaskFilter (project / priority / is_complete)
├── urls.py          # DefaultRouter registration
├── admin.py         # ProjectAdmin, TaskAdmin (+ TaskInline)
├── tests.py         # 17 tests
├── migrations/
└── management/commands/seed_data.py
ORM_NOTES.md         # annotate query, select_related vs prefetch_related, raw SQL equivalent
```

## Setup

### 1. Prerequisites
- Python 3.12+
- PostgreSQL running locally

### 2. Database
```bash
createdb taskflow
psql -d postgres -c "CREATE ROLE taskflow LOGIN PASSWORD 'taskflow' CREATEDB;"
psql -d postgres -c "ALTER DATABASE taskflow OWNER TO taskflow;"
```

### 3. Environment
Create a `.env` file in the project root (it is gitignored):
```env
DB_NAME=taskflow
DB_USER=taskflow
DB_PASSWORD=taskflow
DB_HOST=localhost
DB_PORT=5432
DJANGO_SECRET_KEY=change-me
DJANGO_DEBUG=True
```

### 4. Install & migrate
```bash
python3.12 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
```

### 5. Seed sample data (optional)
```bash
python manage.py seed_data --clear --seed 42   # 50 projects, 200 tasks
```

### 6. Run
```bash
python manage.py createsuperuser     # for /admin/
python manage.py runserver
```

## API reference

Base path: `/api/`

| Method | Endpoint | Description |
|---|---|---|
| GET/POST | `/api/projects/` | List (paginated) / create projects |
| GET/PUT/PATCH/DELETE | `/api/projects/{id}/` | Retrieve / update / delete a project |
| GET | `/api/projects/{id}/summary/` | name + total_tasks + completed_tasks |
| GET/POST | `/api/tasks/` | List (paginated) / create tasks |
| GET/PUT/PATCH/DELETE | `/api/tasks/{id}/` | Retrieve / update / delete a task |

**Task query parameters**: `?project=<id>`, `?priority=low|medium|high|urgent`, `?is_complete=true|false`, `?ordering=due_date|-priority|...`, `?page=<n>`, `?search=<text>`.

### Interactive docs
- **Swagger UI** — http://127.0.0.1:8000/api/docs/
- **ReDoc** — http://127.0.0.1:8000/api/redoc/
- **OpenAPI schema** — http://127.0.0.1:8000/api/schema/

### Example
```bash
curl http://127.0.0.1:8000/api/projects/1/summary/
# {"id":1,"name":"Website Revamp","total_tasks":4,"completed_tasks":3}

curl "http://127.0.0.1:8000/api/tasks/?is_complete=false&priority=urgent"
```

## Tests
```bash
python manage.py test projects
```

## Notes & deliberate simplifications

- **Auth is open** (`AllowAny`): no authentication/permission layer is configured — appropriate for an assessment demo, but a real deployment would add DRF auth + permissions.
- **`SECRET_KEY` / `DEBUG`** are read from the environment; the committed fallback secret key is for local dev only. `.env` is gitignored so no real secret is committed.
- **`Task.assignee`** is free text rather than a FK to a user model — a deliberate simplification per the spec.
- See **`ORM_NOTES.md`** for the annotate query, the `select_related` vs `prefetch_related` rationale, and a raw-SQL equivalent with differences.
