// src/hooks/useApi.ts
import { useState, useEffect, useCallback, useRef } from 'react'
import { apiCall } from '@/lib/apiClient'

export function useApi<T>(url: string, params?: Record<string, string>) {
  const [data,      setData]      = useState<T | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error,     setError]     = useState('')

  // ── The fix: serialize params to a string for comparison ──────
  // JSON.stringify converts the object to a stable string.
  // "{ category: '', search: '' }" always equals itself.
  // React compares strings by VALUE not by reference.
  // So the dependency only changes when the actual values change.
  const paramsKey = JSON.stringify(params ?? {})

  const fetch = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      // Rebuild params from the string inside the callback
      // so we never depend on the object reference
      const parsedParams: Record<string, string> = JSON.parse(paramsKey)

      const qs = new URLSearchParams(
        Object.fromEntries(
          Object.entries(parsedParams).filter(([, v]) => v !== '')
        )
      ).toString()

      const fullUrl = qs ? `${url}?${qs}` : url
      const result  = await apiCall<T>(fullUrl)
      setData(result)
    } catch (err: unknown) {
      const msg = err instanceof Object && 'message' in err
        ? String((err as Record<string, unknown>).message)
        : 'Erreur de chargement.'
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  // paramsKey is a string — React compares it by value ✅
  // url is a string — same ✅
  // No object references in deps → no infinite loop
  }, [url, paramsKey])

  useEffect(() => {
    fetch()
  }, [fetch])

  return { data, isLoading, error, refetch: fetch }
}