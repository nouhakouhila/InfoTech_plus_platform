// src/pages/auth/RegisterPage.tsx
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Loader2, ShieldCheck, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input }  from '@/components/ui/input'
import { Label }  from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { getCsrfCookie, apiCall } from '@/lib/apiClient'

type PageStatus = 'idle' | 'loading' | 'success' | 'error'

export default function RegisterPage() {
  // Token and email come from the invite URL Laravel put in the email
  // e.g. /register?token=abc123&email=new@admin.com
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const email = searchParams.get('email') ?? ''

  const [name,         setName]         = useState('')
  const [password,     setPassword]     = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPwd,      setShowPwd]      = useState(false)
  const [status,       setStatus]       = useState<PageStatus>('idle')
  const [errorMsg,     setErrorMsg]     = useState('')

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorMsg('')

    if (password !== confirmation) {
      setErrorMsg('Passwords do not match.')
      return
    }

    setStatus('loading')

    try {
      await getCsrfCookie()
      await apiCall('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,   // comes from URL — user cannot change it
          token,   // comes from URL — the invite proof
          password,
          password_confirmation: confirmation,
        }),
      })
      setStatus('success')
    } catch (err: unknown) {
      const message =
        err instanceof Object && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Registration failed. Your invite may have expired.'
      setErrorMsg(message)
      setStatus('error')
    }
  }

  // If no token in URL — this person arrived without an invite
  // Show a clear rejection instead of a confusing empty form
  if (!token || !email) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center space-y-3">
            <p className="font-medium text-foreground">Invalid invite link</p>
            <p className="text-sm text-muted-foreground">
              This link is missing required information.
              Please use the link from your invitation email.
            </p>
            <Button variant="outline" asChild>
              <a href="/login">Go to sign in</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">

        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-primary shadow-lg">
            <ShieldCheck className="w-7 h-7 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Infotech+
          </h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Create your account</CardTitle>
            <CardDescription>
              {status === 'success'
                ? 'Your account is ready.'
                : `You have been invited as an admin. Set up your account below.`}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {status === 'success' ? (
              <div className="flex flex-col items-center text-center gap-4 py-2">
                <div className="flex items-center justify-center w-14 h-14 rounded-full bg-green-100">
                  <CheckCircle2 className="w-7 h-7 text-green-600" />
                </div>
                <p className="text-sm text-muted-foreground">
                  Account created successfully. You can now sign in.
                </p>
                <Button className="w-full" asChild>
                  <a href="/login">Go to sign in</a>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">

                {errorMsg !== '' && (
                  <Alert variant="destructive">
                    <AlertDescription>{errorMsg}</AlertDescription>
                  </Alert>
                )}

                {/* Email is pre-filled from invite URL — read only */}
                <div className="space-y-1.5">
                  <Label htmlFor="email">Email address</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    // Read-only — the invite is for this specific email
                    // Allowing changes would break the token verification
                    readOnly
                    className="bg-muted text-muted-foreground cursor-not-allowed"
                  />
                  <p className="text-xs text-muted-foreground">
                    This email is linked to your invite and cannot be changed.
                  </p>
                </div>

                {/* Name */}
                <div className="space-y-1.5">
                  <Label htmlFor="name">Full name</Label>
                  <Input
                    id="name"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={status === 'loading'}
                  />
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPwd ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      placeholder="Min. 12 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={status === 'loading'}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPwd
                        ? <EyeOff className="w-4 h-4" />
                        : <Eye    className="w-4 h-4" />
                      }
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Min. 12 characters — uppercase, numbers, and symbols required.
                  </p>
                </div>

                {/* Confirm password */}
                <div className="space-y-1.5">
                  <Label htmlFor="confirm">Confirm password</Label>
                  <Input
                    id="confirm"
                    type={showPwd ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="Repeat your password"
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                    disabled={status === 'loading'}
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={status === 'loading'}
                >
                  {status === 'loading' ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating account...
                    </>
                  ) : (
                    'Create account'
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}