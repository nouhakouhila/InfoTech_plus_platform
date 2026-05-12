// src/pages/auth/LoginPage.tsx
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Loader2, ShieldCheck, KeyRound, Mail } from 'lucide-react'
import { Button }   from '@/components/ui/button'
import { Input }    from '@/components/ui/input'
import { Label }    from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Card, CardContent, CardDescription,
  CardHeader, CardTitle,
} from '@/components/ui/card'
import { getCsrfCookie, apiCall } from '@/lib/apiClient'

// ── Types ──────────────────────────────────────────────────────

interface LoginResponse {
  message:              string
  user?:                { id: number; name: string; email: string; role: string }
  requires_two_factor?: boolean
  two_factor_method?:   string
  two_factor_token?:    string
}

interface VerifyResponse {
  message: string
  user:    { id: number; name: string; email: string; role: string }
}

type Screen = 'credentials' | 'email_otp' | 'totp'

export default function LoginPage() {
  const navigate = useNavigate()

  // ── Credentials screen ────────────────────────────────────────
  const [email,     setEmail]     = useState('')
  const [password,  setPassword]  = useState('')
  const [showPwd,   setShowPwd]   = useState(false)
  const [credError, setCredError] = useState('')
  const [credLoad,  setCredLoad]  = useState(false)

  // ── 2FA screen ────────────────────────────────────────────────
  const [screen,       setScreen]       = useState<Screen>('credentials')
  const [code,         setCode]         = useState('')
  const [codeError,    setCodeError]    = useState('')
  const [codeLoad,     setCodeLoad]     = useState(false)
  const [resendLoad,   setResendLoad]   = useState(false)
  const [resendMsg,    setResendMsg]    = useState('')

  // ── Step 1: Submit credentials directly via apiCall ───────────
  // We do NOT use Refine's useLogin here because:
  // useLogin → authProvider.login() → returns { success: false }
  // → Refine automatically shows a popup notification
  // → popup fires BEFORE our onError can switch the screen
  // By using apiCall directly, we handle the response ourselves
  // with full control — no Refine notification system involved
  const handleCredentials = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setCredError('')
    setCredLoad(true)

    try {
      await getCsrfCookie()

      const data = await apiCall<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })

      // ── 2FA required ─────────────────────────────────────────
      if (data.requires_two_factor && data.two_factor_token) {
        // Store the temp token for the verification step
        sessionStorage.setItem('2fa_token',  data.two_factor_token)
        sessionStorage.setItem('2fa_method', data.two_factor_method ?? 'email')

        // Switch to the correct 2FA screen — no popup, no Refine involved
        setScreen(data.two_factor_method === 'totp' ? 'totp' : 'email_otp')
        setCredLoad(false)
        return
      }

      // ── Login complete (no 2FA) ───────────────────────────────
      if (data.user) {
        localStorage.setItem('auth_user', JSON.stringify(data.user))
      }

      // Navigate to dashboard — full page reload ensures
      // Refine re-initializes with the new session cookie
      window.location.href = '/dashboard'

    } catch (err: unknown) {
      const message = err instanceof Object && 'message' in err
        ? String((err as Record<string, unknown>).message)
        : 'Login failed. Please try again.'
      setCredError(message)
      setCredLoad(false)
    }
  }

  // ── Step 2: Verify the 2FA code ───────────────────────────────
  const handleCodeVerify = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setCodeError('')
    setCodeLoad(true)

    const tempToken = sessionStorage.getItem('2fa_token')

    if (!tempToken) {
      setCodeError('Session lost. Please sign in again.')
      setScreen('credentials')
      setCodeLoad(false)
      return
    }

    try {
      await getCsrfCookie()

      const data = await apiCall<VerifyResponse>(
        '/api/auth/two-factor/verify',
        {
          method: 'POST',
          body: JSON.stringify({
            two_factor_token: tempToken,
            // Strip hyphens in case user typed a backup code (xxxxx-xxxxx)
            code: code.replace(/-/g, '').trim(),
          }),
        }
      )

      // Verification passed — store user and clean up
      localStorage.setItem('auth_user', JSON.stringify(data.user))
      sessionStorage.removeItem('2fa_token')
      sessionStorage.removeItem('2fa_method')

      window.location.href = '/dashboard'

    } catch (err: unknown) {
      const message = err instanceof Object && 'message' in err
        ? String((err as Record<string, unknown>).message)
        : 'Incorrect code. Please try again.'
      setCodeError(message)
      setCode('')   // clear so user types fresh
      setCodeLoad(false)
    }
  }

  // ── Resend code ───────────────────────────────────────────────
  const handleResend = async () => {
    const tempToken = sessionStorage.getItem('2fa_token')
    if (!tempToken) return

    setResendLoad(true)
    setResendMsg('')
    setCodeError('')

    try {
      await getCsrfCookie()
      await apiCall('/api/auth/two-factor/resend', {
        method: 'POST',
        body: JSON.stringify({ two_factor_token: tempToken }),
      })
      setResendMsg('A new code has been sent to your email.')
      setCode('')
    } catch (err: unknown) {
      const message = err instanceof Object && 'message' in err
        ? String((err as Record<string, unknown>).message)
        : 'Failed to resend. Please try again.'
      setCodeError(message)
    } finally {
      setResendLoad(false)
    }
  }

//--Email fallback for lost phone (TOTP) ─────────────────────────────────

const handleEmailFallback = async () => {
  const tempToken = sessionStorage.getItem('2fa_token')
  if (!tempToken) return

  setResendLoad(true)
  setCodeError('')
  setResendMsg('')

  try {
    await getCsrfCookie()

    const data = await apiCall<{
      message:           string
      two_factor_token:  string
      two_factor_method: string
    }>('/api/auth/two-factor/email-fallback', {
      method: 'POST',
      body: JSON.stringify({ two_factor_token: tempToken }),
    })

    // Backend issued a new token with method = 'email'
    // Update sessionStorage so verify uses the new token
    sessionStorage.setItem('2fa_token',  data.two_factor_token)
    sessionStorage.setItem('2fa_method', 'email')

    // Switch to email OTP screen
    setCode('')
    setScreen('email_otp')
    setResendMsg('Recovery code sent. Check your email.')

  } catch (err: unknown) {
    const message = err instanceof Object && 'message' in err
      ? String((err as Record<string, unknown>).message)
      : 'Failed to send recovery code.'
    setCodeError(message)
  } finally {
    setResendLoad(false)
  }
}

  // ── Go back to credentials ────────────────────────────────────
  const handleBack = () => {
    sessionStorage.removeItem('2fa_token')
    sessionStorage.removeItem('2fa_method')
    setScreen('credentials')
    setCode('')
    setCodeError('')
    setResendMsg('')
  }

  // ── Render ────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">

        {/* Brand */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-primary shadow-lg">
            <ShieldCheck className="w-7 h-7 text-primary-foreground" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Infotech+
            </h1>
            <p className="text-sm text-muted-foreground">Secure Admin Panel</p>
          </div>
        </div>

        {/* ── SCREEN 1: Email + Password ─────────────────────── */}
        {screen === 'credentials' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Sign in</CardTitle>
              <CardDescription>
                Enter your credentials to access the dashboard
              </CardDescription>
            </CardHeader>

            <CardContent>
              {credError !== '' && (
                <Alert variant="destructive" className="mb-4">
                  <AlertDescription>{credError}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleCredentials} className="space-y-4">

                <div className="space-y-1.5">
                  <Label htmlFor="email">Email address</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="admin@infotech.local"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    disabled={credLoad}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <a
                      href="/forgot-password"
                      className="text-xs text-primary hover:underline underline-offset-4"
                    >
                      Forgot password?
                    </a>
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPwd ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      placeholder="••••••••••••"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      disabled={credLoad}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd(v => !v)}
                      aria-label={showPwd ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPwd
                        ? <EyeOff className="w-4 h-4" />
                        : <Eye    className="w-4 h-4" />
                      }
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={credLoad}
                >
                  {credLoad
                    ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Signing in...</>
                    : 'Sign in'
                  }
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* ── SCREEN 2: Email OTP ────────────────────────────── */}
        {screen === 'email_otp' && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Mail className="w-4 h-4 text-primary" />
                </div>
                <CardTitle className="text-xl">Check your email</CardTitle>
              </div>
              <CardDescription>
                We sent a 6-digit verification code to{' '}
                <span className="font-medium text-foreground">{email}</span>
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              {codeError !== '' && (
                <Alert variant="destructive">
                  <AlertDescription>{codeError}</AlertDescription>
                </Alert>
              )}

              {resendMsg !== '' && (
                <Alert className="border-green-200 bg-green-50 text-green-800">
                  <AlertDescription>{resendMsg}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleCodeVerify} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email-code">Verification code</Label>
                  <Input
                    id="email-code"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    placeholder="000000"
                    value={code}
                    onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                    disabled={codeLoad}
                    // Wide letter spacing makes it look like a proper code input
                    className="text-center text-2xl tracking-[0.5em] font-mono h-14"
                    autoComplete="one-time-code"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={codeLoad || code.length !== 6}
                >
                  {codeLoad
                    ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Verifying...</>
                    : 'Verify code'
                  }
                </Button>
              </form>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendLoad}
                  className="text-xs text-primary hover:underline underline-offset-4 disabled:opacity-50"
                >
                  {resendLoad ? 'Sending...' : "Didn't receive it? Resend"}
                </button>
                <button
                  type="button"
                  onClick={handleBack}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  ← Use different account
                </button>
              </div>

              <p className="text-xs text-center text-muted-foreground">
                Code expires in 10 minutes · Check your spam folder
              </p>
            </CardContent>
          </Card>
        )}

        {/* ── SCREEN 3: TOTP Authenticator App ──────────────── */}
{screen === 'totp' && (
  <Card>
    <CardHeader>
      <div className="flex items-center gap-2 mb-1">
        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
          <KeyRound className="w-4 h-4 text-primary" />
        </div>
        <CardTitle className="text-xl">Authenticator code</CardTitle>
      </div>
      <CardDescription>
        Open your authenticator app and enter the current 6-digit code.
        Or enter a 10-character backup code.
      </CardDescription>
    </CardHeader>

    <CardContent className="space-y-4">
      {codeError !== '' && (
        <Alert variant="destructive">
          <AlertDescription>{codeError}</AlertDescription>
        </Alert>
      )}

      {resendMsg !== '' && (
        <Alert className="border-green-200 bg-green-50 text-green-800">
          <AlertDescription>{resendMsg}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleCodeVerify} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="totp-code">Code</Label>
          <Input
            id="totp-code"
            type="text"
            inputMode="numeric"
            maxLength={12}
            required
            placeholder="000000"
            value={code}
            onChange={e => setCode(e.target.value.replace(/[^0-9a-f-]/gi, ''))}
            disabled={codeLoad}
            className="text-center text-2xl tracking-[0.5em] font-mono h-14"
            autoComplete="one-time-code"
          />
          <p className="text-xs text-muted-foreground text-center">
            Code refreshes every 30 seconds
          </p>
        </div>

        <Button
          type="submit"
          className="w-full"
          disabled={codeLoad || code.replace(/-/g, '').length < 6}
        >
          {codeLoad
            ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Verifying...</>
            : 'Verify code'
          }
        </Button>
      </form>

      {/* Lost phone — triggers email fallback */}
      <div className="border-t border-border pt-3 space-y-2">
        <p className="text-xs text-muted-foreground text-center">
          Lost your phone or backup codes?
        </p>
        <Button
          variant="outline"
          size="sm"
          className="w-full gap-2 text-muted-foreground"
          onClick={handleEmailFallback}
          disabled={resendLoad}
        >
          {resendLoad
            ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Sending...</>
            : <><Mail className="w-3.5 h-3.5" />Send recovery code to email</>
          }
        </Button>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleBack}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          ← Use different account
        </button>
      </div>
    </CardContent>
  </Card>
)}
        <p className="text-center text-xs text-muted-foreground">
          Infotech+ · All sessions are encrypted and monitored
        </p>
      </div>
    </div>
  )
}