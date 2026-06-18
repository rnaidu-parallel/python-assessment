import axios, {
  AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios'
import { useAuthStore } from '@/store/auth'

/**
 * Reusable, app-wide Axios instance.
 *
 * Responsibilities:
 *  - single source of truth for `baseURL` (proxied to Django in dev — see vite.config.ts)
 *  - request interceptor: attach the auth token (Bearer) when present
 *  - response interceptor: normalize every failure into a typed `ApiError`,
 *    and react to 401s centrally instead of in every call site.
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'

// --- token storage -----------------------------------------------------------
// Backed by the Zustand auth store (persisted to localStorage). Accessed via
// getState() so module-level interceptor code can read it without a hook.
export const authToken = {
  get: () => useAuthStore.getState().token,
  set: (token: string) => useAuthStore.getState().setToken(token),
  clear: () => useAuthStore.getState().clearToken(),
}

// --- normalized error shape --------------------------------------------------
export class ApiError extends Error {
  /** HTTP status, or 0 for network/timeout/cancel errors. */
  readonly status: number
  /** Parsed response body, when the server returned one. */
  readonly data: unknown

  constructor(message: string, status: number, data: unknown = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

/** Best-effort human-readable message out of a DRF error body. */
function messageFromBody(data: unknown, fallback: string): string {
  if (!data || typeof data !== 'object') return fallback
  const body = data as Record<string, unknown>
  if (typeof body.detail === 'string') return body.detail
  // DRF field errors: { field: ["msg", ...] } -> first message we find.
  for (const value of Object.values(body)) {
    if (typeof value === 'string') return value
    if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
  }
  return fallback
}

// --- instance ----------------------------------------------------------------
export const apiClient: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15_000,
})

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = authToken.get()
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    // Network error, timeout, or request cancelled — no HTTP response.
    if (!error.response) {
      const isTimeout = error.code === 'ECONNABORTED'
      return Promise.reject(
        new ApiError(
          isTimeout ? 'The request timed out.' : 'Network error — is the API reachable?',
          0,
        ),
      )
    }

    const { status, data } = error.response

    // Centralized auth handling: drop the dead token so the app can re-auth.
    if (status === 401) {
      authToken.clear()
    }

    const fallback =
      status >= 500 ? 'Something went wrong on the server.' : 'Request failed.'
    return Promise.reject(new ApiError(messageFromBody(data, fallback), status, data))
  },
)
