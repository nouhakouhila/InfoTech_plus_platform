// src/providers/authProvider.ts
import type { AuthProvider } from '@refinedev/core'
import { apiCall, getCsrfCookie } from '../lib/apiClient'

interface AuthUser {
  id: number; name: string; email: string; role: string
}

interface LoginResponse {
  message:              string
  user?:                AuthUser
  requires_two_factor?: boolean
  two_factor_token?:    string
  two_factor_method?:   string
}

export const authProvider: AuthProvider = {

  login: async ({ email, password }) => {
    try {
      await getCsrfCookie()

      const data = await apiCall<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })

      // ── 2FA required ────────────────────────────────────────────
      // Server returned 202 with requires_two_factor: true
      // We store the temp token and signal Refine to show 2FA screen
   if (data.requires_two_factor && data.two_factor_token) {
    sessionStorage.setItem('2fa_token',  data.two_factor_token)
    sessionStorage.setItem('2fa_method', data.two_factor_method ?? 'email')

    return {
        success: false,
        error: {
            name:    'TWO_FACTOR_REQUIRED',
            message: 'TWO_FACTOR_REQUIRED',
        },
    }
}
      // ── Normal login (no 2FA) ────────────────────────────────────
      if (data.user) {
        localStorage.setItem('auth_user', JSON.stringify(data.user))
      }

      return { success: true, redirectTo: '/dashboard' }

    } catch (error: unknown) {
      const err = error as Record<string, unknown>
      return {
        success: false,
        error: {
          name:    'Login failed',
          message: String(err?.message ?? 'Invalid credentials.'),
        },
      }
    }
  },

  logout: async () => {
    try {
      await getCsrfCookie()
      await apiCall('/api/auth/logout', { method: 'POST' })
    } catch { /* still clear local state */ } finally {
      localStorage.removeItem('auth_user')
      sessionStorage.removeItem('2fa_token')
    }
    return { success: true, redirectTo: '/login' }
  },

  check: async () => {
    try {
      await apiCall('/api/auth/me', { method: 'GET' })
      return { authenticated: true }
    } catch {
      localStorage.removeItem('auth_user')
      return {
        authenticated: false,
        redirectTo: '/login',
        error: { name: 'Unauthorized', message: 'Please sign in.' },
      }
    }
  },

  getIdentity: async () => {
    const raw = localStorage.getItem('auth_user')
    if (!raw) return null
    const user: AuthUser = JSON.parse(raw)
    return {
      ...user,
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=006ACC&color=fff`,
    }
  },

  onError: async (error) => {
    if (error?.status === 401) {
      return { logout: true, redirectTo: '/login' }
    }
    return { error }
  },
}