# Session Log — TaskFlow (full stack)

A faithful, step-by-step record of how this project was built with **Claude Code** —
the requests, the discussion and decisions, the implementation, the unit tests, the
end-to-end verification, and the review/iteration loops. It is organized as two phases:
the Django REST **backend** and the React **frontend** that consumes it.

Each frontend step below follows the same working rhythm we used throughout:
**discuss → decide → implement → verify → quality-gate (lint/build/test)**, often with a
real-browser pass driven through Chrome DevTools.

- Backend phase detail: [`backend/SESSION_LOG.md`](backend/SESSION_LOG.md)

---

## Phase A — Backend (Django + DRF + PostgreSQL)

Summary (full chronology in `backend/SESSION_LOG.md`):

1. **Scaffold** — `taskflow` project + `projects` app; `Project`/`Task` models with
   `TextChoices` enums and a `tasks` FK; PostgreSQL via gitignored `.env`; Django Admin
   with `list_display`/filters/inlines.
2. **CRUD API + ORM exercises** — DRF `ModelViewSet`s + `DefaultRouter`; task filtering
   (`project`/`priority`/`is_complete`); single-query `summary` action;
   `select_related` N+1 fix; `ORM_NOTES.md` with the annotate query and raw-SQL equivalent.
3. **Tests** — `APITestCase` suite incl. an `assertNumQueries` N+1 regression guard.
4. **Seed command** — 50 projects + ~200 tasks (Faker, weighted, deterministic).
5. **Swagger** — drf-spectacular schema + Swagger UI/ReDoc, validates with zero warnings.
6. **Review/docs** — fixed `summary` 404 body, `task_count` N+1 on the project list,
   added a `Task(is_complete, due_date)` index; documented simplifications.

Backend suite at the start of Phase B: **17 tests, all green**.
**API the frontend builds on:** paginated `/api/projects/`, `/api/projects/{id}/summary/`
(`total_tasks`/`completed_tasks`), `/api/tasks/?project=`, and `PATCH /api/tasks/{id}/`.

---

## Phase B — Frontend (React + Vite + TypeScript)

### Step 1 — Scaffold the SPA
**Request:** Set up a frontend with React 18+, Vite, TypeScript, TailwindCSS, React Router,
and Zustand or React Query; a folder structure with pages (Dashboard, ProjectDetail,
NotFound) and a shared Layout with sidebar navigation; route definitions with a catch-all
404 route.

**Discussion / decisions:**
- Greenfield, empty directory → chose sensible defaults and executed (no planning stall).
- Used **Tailwind v4** via the `@tailwindcss/vite` plugin (current approach, not the old
  PostCSS config). Added a `@/` path alias in both Vite and `tsconfig`.
- React 19 came from the Vite template — satisfies "18+".

**Implementation:** `npm create vite` (react-ts); installed `react-router-dom`,
`@tanstack/react-query`, `zustand`, Tailwind. Built `Layout` (sidebar + `Outlet`),
`Dashboard`/`ProjectDetail`/`NotFound`, `App` routes with a `*` catch-all, and the
provider wiring in `main.tsx`. Removed template cruft.

**Iteration:** `tsc -b` failed on `baseUrl` (deprecated for TS7) → removed it, kept `paths`.
**Quality gate:** `npm run build` clean; dev-server smoke test (root 200, assets served).

### Step 2 — ProjectCard + Dashboard data + filtering (mock API)
**Request (added mid-step):** Build a typed `ProjectCard` (status badge, task count,
progress bar); a Dashboard that fetches projects from a mock API and renders a grid of
cards; client-side filtering by status (All/Active/Completed) and a search bar by name;
use Zustand **or** React Query — and justify the choice.

**Discussion / decisions (the state-management call):**
- **React Query for server state** (projects are remote, async, cacheable → loading/error/
  refetch for free) and **local `useState` for filter/search** (ephemeral UI state only this
  page reads). Zustand left installed but not forced — using it here would be ceremony.
  This justification was written out in the reply, not just asserted.

**Implementation:** `types/project.ts`; a `public/projects.json` mock + an `api` layer with
simulated latency; React Query hooks; `StatusBadge`, `ProgressBar`, `ProjectCard`;
Dashboard grid with status pills + search and **loading / error / empty** states;
`ProjectDetail` and `NotFound`.
**Quality gate:** build clean; dev smoke test.

*(Communication note: the session ran in "caveman" compressed mode by request, then the
user said "stop caveman" and normal prose resumed.)*

### Step 3 — Restructure into a monorepo
**Request:** This is the frontend of the `agent_ai` project (Python backend already built);
move the current backend files into a `backend/` folder and the frontend into `frontend/`.

**Discussion / decisions:** Inspected both trees — `agent_ai` is its own git repo (Django),
`agent_ai_frontend` was untracked under the parent `career` repo. Chose `git mv` for the
backend so **history is preserved as renames**, plain `mv` for gitignored paths
(`venv/`, `.env`).

**Implementation:** created `backend/` and `frontend/`; moved files in.
**Verification:** `git status` showed `R` (renames) for every tracked backend file;
`git check-ignore` confirmed `node_modules`/`dist` stayed ignored; the frontend still built
from its new location; no leftover directory.

### Step 4 — Connect to the real REST API
**Request:** Connect the Dashboard to a real (or mock) REST API with loading skeletons,
error states, and empty states; add an **optimistic update** when toggling a task's
`is_complete`; create a **reusable API client module** (an Axios instance with interceptors
for auth tokens and error handling).

**Discussion / decisions (after reading the backend source):**
- Read `urls`, `models`, `serializers`, `views`, `filters`, `settings` to learn the real
  contract: **integer ids, 5 statuses, `task_count`, DRF pagination envelope**, a separate
  `/summary/` endpoint, `/tasks/?project=`, and `PATCH /tasks/{id}/`.
- Backend has **no CORS and no auth** → used a **Vite dev proxy** (`/api → :8000`) to stay
  same-origin, and still built the **Bearer-token interceptor** per the brief (forward-looking).
- Optimistic toggle must update **two** caches: the task list *and* the project summary's
  `completed_tasks`, so the checkbox and progress bar both move instantly.

**Implementation:** `api/client.ts` (request interceptor → token; response interceptor →
typed `ApiError`, DRF detail/field-error extraction, network-vs-timeout, 401 clears token);
`api/projects.ts`, `api/tasks.ts`, `api/queries.ts` (incl. `useToggleTaskComplete` with
cancel → snapshot → optimistic write → rollback-on-error → revalidate-on-settle); retyped
everything; `Skeleton`, `StateViews`, `TaskItem`; Dashboard and ProjectDetail rebuilt for
real data. Removed the now-unused `public/projects.json`.

**Verification (live against Django):** ran migrations, started the server, and confirmed
via `curl` the list, `/summary/`, `/tasks/?project=`, and a full **PATCH round-trip**
(`is_complete` true → `completed_tasks` 3→4, then reverted) — proving the optimistic math
matches the server. Confirmed the Vite proxy forwards correctly.
**Quality gate:** build clean.

**Also delivered:** a single, copy-paste **Modal generation prompt** at
`frontend/docs/prompts/modal.md` (typed props, ARIA dialog, focus trap + restore, overlay
close with the mousedown-inside guard, enter/exit animation honoring
`prefers-reduced-motion`, customizable footer slot).

### Step 5 — Unit tests (Vitest + React Testing Library)
**Request:** Add unit tests for the frontend.

**Discussion / decisions:** Chose **Vitest + RTL + jsdom + user-event** (the standard Vite
stack). Tested the two highest-value areas against their real implementations (only the
network boundary stubbed): the **Axios interceptors** and the **optimistic mutation**.

**Implementation:** Vitest `test` block in `vite.config.ts`; `src/test/setup.ts`,
`utils.tsx` (`renderWithProviders` = QueryClient + MemoryRouter), `fixtures.ts` (typed
factories). Test files: `client.test.ts` (token attach/no-token, `ApiError`, 401, 5xx,
network, timeout), `queries.test.tsx` (optimistic flip + summary bump, rollback, success),
`Dashboard.test.tsx`, `ProjectCard`, `TaskItem`, `ProgressBar`, `StatusBadge`. Added
`test`/`test:watch`/`test:coverage` scripts and wired Vitest types into `tsconfig.app.json`.

**Iteration (a real debugging loop):** first run had **3 failures** — the hook-only
mutation test seeded the cache with no `useQuery` observer, so the default `gcTime: 0`
garbage-collected the entries before assertions. Fixed by giving that test a dedicated
client with `gcTime: Infinity`. **Result: 27 tests green**, build still clean.

### Step 6 — Run both services + full-story verification + review + global docs
**Request:** Run both frontend and backend so everything can be tested from the frontend;
thoroughly review all code; make the README global for both; same for the session log.

**Run + end-to-end (real browser via Chrome DevTools):** started both servers; smoke-tested
the proxied endpoints; then **drove the actual UI** — dashboard rendered 20 cards with live
progress, navigated into a project, **toggled a task → 3/4 → 4/4, 100% instantly**, the task
re-sorted (server ordering after refetch), **zero console errors**. Reverted the toggle to
leave the DB clean.

**Thorough code review** (delivered as findings by severity): flagged the dashboard
**N+1** (per-card `/summary/`), **page-1-only** filtering/search, **unused Zustand**, an
invalid-`:id` blank page, the redundant `/projects` route, and the stale page title —
alongside the strengths (the Axios abstraction, the correct optimistic flow, the
state-split, the test coverage).

**Global docs:** created repo-level `README.md` and `SESSION_LOG.md` covering both services;
trimmed the frontend's Vite-boilerplate README to a pointer.

### Step 7 — Branding fix
**Request:** "Why do I see CanvasX on the frontend? It's not needed."
Renamed the stray sidebar brand to **TaskFlow** to match the backend project.

### Step 8 — "Fix all issues, top-notch quality" (hardening pass)
**Request:** Fix every item from the review; quality should be top notch.

Worked through the whole review across both services:

**Backend**
- Added `completed_task_count` to `ProjectSerializer` via a conditional `Count` annotation
  on `ProjectViewSet` — **kills the dashboard N+1** (progress now comes from the list
  payload, not a request per card).
- Added `ProjectFilter` for server-side `?status=`; `?search=` already worked.
- **+4 tests**: the new field, the status filter, search, and an `assertNumQueries(2)`
  guard proving the counts add **no per-row queries**. Backend suite: **17 → 21, all green.**

**Frontend**
- **Server-side filter + debounced search + `useInfiniteQuery` "Load more"** so results are
  correct across all 50 projects, not just page 1; `keepPreviousData` keeps the grid visible
  (dimmed) while a new filter loads. Added a `useDebouncedValue` hook.
- `ProjectCard` reads progress straight from the payload — **no per-card query**.
- Toggle now also invalidates the **project-list root**, so the dashboard stays in sync after
  a completion change.
- Gave **Zustand a real job**: a persisted `store/auth.ts` the Axios client reads for its
  token (replacing raw `localStorage`).
- Edge cases & polish: invalid `/projects/abc` → NotFound; `/projects` redirects to `/`;
  sidebar trimmed to one item; page `<title>` → TaskFlow.
- **Lint loop:** `eslint` flagged `StatusBadge` for exporting both a component and a constant
  (Fast-Refresh rule) → split the label/style maps into `lib/status.ts`. Lint clean.
- Tests updated for the new shapes (infinite query, payload-driven card): **27 → 28, green.**

**Re-verification (real browser again):** dashboard (20 of 50, progress from payload, no
per-card calls) → **server-side "Completed" filter → 16 of 16, surfacing projects from
beyond page 1** (the pagination-correctness fix, proven) → optimistic toggle (3/4 → 4/4
instant) → **dashboard reflected the change on return** (list-root invalidation) → **zero
console errors**. DB restored.

**Final quality gates:** frontend `lint` clean, `build` clean, **28 tests**; backend
**21 tests**. Updated README + this log to drop the now-fixed simplifications.

---

## Effort summary

- **8 request/response cycles** on the frontend, each run discuss → implement → verify.
- **49 tests total** at the end — **28 frontend** (Vitest/RTL) + **21 backend** (DRF) — all
  green, including N+1 `assertNumQueries` guards on both sides.
- **Verified the running app in a real browser three times** (after the API wiring, after
  the review, and after the hardening pass), each time driving the UI and checking the
  console, then restoring any mutated data.
- **Two debugging loops solved on the spot** — the `gcTime` cache-GC in tests and the
  Fast-Refresh lint rule — plus the TS7 `baseUrl` deprecation during scaffolding.
- **Quality gates enforced continuously:** `tsc -b` + Vite build, ESLint, and the unit
  suites were re-run after every substantive change, not just at the end.

## Deliverables also produced
- **Modal generation prompt** — `frontend/docs/prompts/modal.md`: a single prompt for a
  fully typed, accessible, reusable Modal (focus trap, overlay close, animation,
  customizable footer slot).
- Consolidated repo-level README and this session log covering both services.
