# TaskFlow — frontend

React 19 + Vite + TypeScript + TailwindCSS + React Router + TanStack Query.
Consumes the Django API in [`../backend`](../backend) over `/api` (proxied by Vite in dev).

See the repo-level [`../README.md`](../README.md) for full setup, architecture, and the
combined backend + frontend run instructions.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173 (backend must be running on :8000)
```

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Dev server with the `/api` → `localhost:8000` proxy |
| `npm run build` | Type-check (`tsc -b`) and production build |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:coverage` | Coverage report |
| `npm run lint` | ESLint |

`VITE_API_BASE_URL` overrides the API base (default `/api`).
