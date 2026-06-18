import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Client-side auth state.
 *
 * The Axios client reads the token from here (outside React via
 * `useAuthStore.getState()`), and components can subscribe to it reactively.
 * Persisted to localStorage so a token survives reloads. This is the single
 * source of truth a real sign-in flow would write to.
 */
interface AuthState {
  token: string | null
  setToken: (token: string) => void
  clearToken: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      setToken: (token) => set({ token }),
      clearToken: () => set({ token: null }),
    }),
    { name: 'taskflow.auth' },
  ),
)
