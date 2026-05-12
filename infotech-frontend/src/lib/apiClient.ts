// src/lib/apiClient.ts
const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';

// Gets the CSRF cookie from Laravel before any POST request.
// Sanctum sets two cookies in response:
//   XSRF-TOKEN      → readable by JS, we send it as a header
//   laravel_session → HttpOnly, browser manages it silently
export async function getCsrfCookie(): Promise<void> {
  await fetch(`${API_BASE}/sanctum/csrf-cookie`, {
    credentials: 'include',  // must include cookies on cross-origin
  });
}

// Reads the XSRF-TOKEN value out of document.cookie.
// Laravel URL-encodes the value, so we decode it before sending.
function getXsrfToken(): string {
  const match = document.cookie
    .split('; ')
    .find(row => row.startsWith('XSRF-TOKEN='));
  return match ? decodeURIComponent(match.split('=')[1]) : '';
}

// Central fetch wrapper — ALL network calls go through here.
// Handles: credentials, CSRF header, JSON content-type, error throwing.
export async function apiCall<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    credentials: 'include',       // attach session cookie on every request
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',     // makes Laravel return JSON errors, not HTML
      'X-XSRF-TOKEN': getXsrfToken(),   // CSRF protection on every POST/PUT/DELETE
      ...((options.headers as Record<string, string>) ?? {}),
    },
  });

  if (!response.ok) {
    // Parse Laravel's error shape: { message, errors? }
    const err = await response.json().catch(() => ({ message: 'Request failed.' }));
    // Throw an object so callers can read .message and .errors
    throw { status: response.status, ...err };
  }

  return response.json() as Promise<T>;
}