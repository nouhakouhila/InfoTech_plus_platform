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

export default function ResetPasswordPage() {
  // useSearchParams reads ?token=...&email=... from the URL Laravel puts in the email link
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const email = searchParams.get('email') ?? ''

  const [password,     setPassword]     = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPwd,      setShowPwd]      = useState(false)
  const [status,       setStatus]       = useState<PageStatus>('idle')
  const [errorMsg,     setErrorMsg]     = useState('')

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorMsg('')

    // Client-side check before sending to server — saves a round trip
    // and gives the user instant feedback without waiting for the network
    if (password !== confirmation) {
      setErrorMsg('Passwords do not match.')
      return
    }

    setStatus('loading')

    try {
      await getCsrfCookie()
      await apiCall('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email,
          token,
          password,
          password_confirmation: confirmation, // Laravel expects this exact field name
        }),
      })
      setStatus('success')
    } catch (err: unknown) {
      const message =
        err instanceof Object && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'This link may have expired. Please request a new one.'
      setErrorMsg(message)
      setStatus('error')
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">

        {/* Brand */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-primary shadow-lg">
            <ShieldCheck className="w-7 h-7 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Infotech+</h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Set new password</CardTitle>
            <CardDescription>
              {status === 'success'
                ? 'Your password has been updated successfully.'
                : 'Min. 12 characters — use uppercase, numbers, and symbols.'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {/* SUCCESS STATE */}
            {status === 'success' ? (
              <div className="flex flex-col items-center text-center gap-4 py-2">
                <div className="flex items-center justify-center w-14 h-14 rounded-full bg-green-100">
                  <CheckCircle2 className="w-7 h-7 text-green-600" />
                </div>
                <p className="text-sm text-muted-foreground">
                  You can now sign in with your new password.
                </p>
                <Button className="w-full" asChild>
                  <a href="/login">Go to sign in</a>
                </Button>
              </div>
            ) : (
              /* FORM STATE */
              <form onSubmit={handleSubmit} className="space-y-4">
                {errorMsg !== '' && (
                  <Alert variant="destructive">
                    <AlertDescription>{errorMsg}</AlertDescription>
                  </Alert>
                )}

                {/* New password */}
                <div className="space-y-1.5">
                  <Label htmlFor="password">New password</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPwd ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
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
                </div>

                {/* Confirm password */}
                <div className="space-y-1.5">
                  <Label htmlFor="confirm">Confirm password</Label>
                  <Input
                    id="confirm"
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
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
                      Updating...
                    </>
                  ) : (
                    'Update password'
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