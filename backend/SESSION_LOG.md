# Session Log — TaskFlow build

A chronological log of the Claude Code session that produced this project, kept as a record of how it was built and what decisions were made.

---

## 1. Scaffold the project

**Request:** New Django project `taskflow` with a single app `projects`; Python 3.12+, Django 5.x, DRF; models `Project` (name, description, status, created_at, updated_at) and `Task` (title, project FK, assignee, priority choice, due_date, is_complete); migrations against PostgreSQL; both models in Django Admin with meaningful `list_display` + filters.

**Done:**
- Created venv (Python 3.12.10), installed Django 5.2.15, DRF, psycopg2-binary, python-dotenv.
- Hit a broken local PostgreSQL@14 (stale `icu4c` link after an icu4c upgrade → `libicui18n.74.dylib` not found). Fixed by `brew reinstall postgresql@14` to relink, then started the service.
- Created the `taskflow` role + database; granted `CREATEDB` (needed later for the test database).
- `django-admin startproject taskflow .` + `startapp projects`.
- Wired settings to read DB + secret/debug from a gitignored `.env` via python-dotenv; switched `DATABASES` to the PostgreSQL backend.
- Implemented `Project` and `Task` models with `TextChoices` enums, `related_name='tasks'`, `on_delete=CASCADE`, sensible `Meta.ordering`.
- Registered both models in admin with `list_display`, `list_filter`, `search_fields`, `date_hierarchy`, `list_editable`, `autocomplete_fields`, and a `TaskInline`.
- `makemigrations` + `migrate`; verified tables, columns, and FK in PostgreSQL. Created an `admin` superuser. Confirmed the server boots and `/admin/` responds.

## 2. CRUD API + ORM exercises

**Request:** Full CRUD API with DRF ViewSets + Routers; task filtering by project/priority/is_complete via query params; custom `GET /api/projects/{id}/summary/`; pagination (page size 20) + ordering. Plus three ORM exercises: an `annotate` query (task count + most recent due date in one query), an N+1 fix with `select_related` vs `prefetch_related` rationale, and a raw-SQL equivalent of the annotate query.

**Done:**
- Added serializers (`ProjectSerializer`, `TaskSerializer`, `ProjectSummarySerializer`).
- Added `ProjectViewSet` (+ `summary` action) and `TaskViewSet`; `DefaultRouter` mounted at `/api/`.
- `TaskFilter` (django-filter) for `project` / `priority` / `is_complete`; global filter + ordering backends; page size 20.
- `summary` computes counts in a single aggregate query (`Count` + filtered `Count(filter=Q(...))`).
- `TaskViewSet` uses `select_related('project')` to kill the N+1 on `project.name`.
- End-to-end smoke test via curl (create project/tasks, filter, paginate, summary), then cleaned up the test rows.
- Wrote **`ORM_NOTES.md`**: the annotate query, `select_related` (to-one FK → JOIN) vs `prefetch_related` (to-many → second query) explanation, and the *actual* generated SQL captured via `str(queryset.query)` plus a runnable `Model.objects.raw()` equivalent and the differences (GROUP-BY-on-PK, explicit columns vs `*`, LEFT vs INNER join, typed instances, parameterization/portability). Verified the raw query against the DB.

## 3. Tests

**Request:** Add unit tests.

**Done:** 16 DRF `APITestCase` tests across models, project CRUD, the summary action (counts, 404, empty project), task CRUD + all filters + ordering, and pagination (page size 20). Notable: `test_project_name_no_n_plus_one` wraps the list call in `assertNumQueries(2)` and touches `project_name` on every row, locking in the `select_related` fix. All green against a throwaway `test_taskflow` database.

## 4. Seed command

**Request:** Custom management command seeding 50 realistic projects + 200 tasks with varied priorities and due dates.

**Done:** `projects/management/commands/seed_data.py` using Faker. Weighted status/priority distributions; due dates spread −60..+90 days with ~15% null; completion correlated with due date (past-due more likely complete); curated project/task name pools; `@transaction.atomic`; `--projects`, `--tasks`, `--clear`, `--seed` flags; `bulk_create` reading PKs off the returned objects (PostgreSQL `RETURNING`); input validation. Verified the resulting distribution (e.g. status active 21 / completed 16 / …, priority medium 80 / low 49 / …).

## 5. Swagger

**Request:** Start the service and test the APIs via Swagger.

**Done:** Added drf-spectacular; `DEFAULT_SCHEMA_CLASS` + `SPECTACULAR_SETTINGS`; routes for `/api/schema/`, `/api/docs/` (Swagger UI), `/api/redoc/`. Annotated the `summary` action with `@extend_schema(responses=ProjectSummarySerializer)`. Schema passes `spectacular --validate --fail-on-warn` (zero warnings). Started the server; all docs + API endpoints return 200.

## 6. Endpoint confirmations

- **Summary** confirmed via curl: `GET /api/projects/53/summary/` → `{"id":53,"name":"Compliance Redesign","total_tasks":4,"completed_tasks":3}`, cross-checked against raw DB counts.
- **Pagination** confirmed: `count:200`, 20 results/page, correct `next`/`previous` at page 1/2/10 boundaries, and `HTTP 404 {"detail":"Invalid page."}` on an out-of-range page.

## 7. .gitignore

Extended the initial `.gitignore` with Python/build/test artifacts and tightened the env/secrets section. Verified key paths (`venv/`, `.env`, `*.pyc`, `db.sqlite3`, `.DS_Store`) are ignored via `git check-ignore`.

## 8. Review, docs, and publish

**Request:** Meticulously review the repo, add this session log, add a README, commit and push.

**Done — review (independent reviewer) surfaced and fixed:**
- **`summary` 404** now uses `rest_framework.generics.get_object_or_404` → idiomatic DRF `{"detail": ...}` body instead of a bare empty 404.
- **`task_count` N+1 on the Project list** fixed: `ProjectViewSet` annotates `task_count=Count('tasks')`, and the serializer's `task_count` is a `SerializerMethodField` that prefers the annotation and falls back to a direct count (keeps create responses correct).
- **DB index** added on `Task(is_complete, due_date)` matching the default ordering and common filter (migration `0002`).
- Added a negative-path test (invalid `priority` → 400). Suite now 17 tests, all green.
- README documents deliberate simplifications (open `AllowAny` auth, env-driven secret/debug, free-text `assignee`).

**Strengths noted by the review:** correctly diagnosed + tested N+1, single-query summary, documented custom-action schema, and a thorough seed command.
