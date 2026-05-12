import { useState, type FormEvent } from 'react'
import { ArrowLeft, Mail, Loader2, ShieldCheck } from 'lucide-react'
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

// Three possible page states — drives what renders on screen
type PageStatus = 'idle' | 'loading' | 'sent' | 'error'

export default function ForgotPasswordPage() {
  const [email,  setEmail]  = useState('')
  const [status, setStatus] = useState<PageStatus>('idle')

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setStatus('loading')

    try {
      await getCsrfCookie()
      await apiCall('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      // Always set 'sent' — even if email doesn't exist in DB.
      // We never tell the user whether the email was found.
      // This prevents attackers from checking which emails are registered.
      setStatus('sent')
    } catch {
      // Only real network failures reach here (server down, no connection).
      // "Email not found" never reaches here — backend stays silent about it.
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
            <CardTitle className="text-xl">Reset your password</CardTitle>
            <CardDescription>
              {status === 'sent'
                ? 'Check your inbox for the reset link.'
                : "Enter your email and we'll send you a reset link."}
            </CardDescription>
          </CardHeader>

          <CardContent>
            {/* SUCCESS STATE — shown after submit, regardless of whether email existed */}
            {status === 'sent' ? (
              <div className="flex flex-col items-center text-center gap-4 py-2">
                <div className="flex items-center justify-center w-14 h-14 rounded-full bg-primary/10">
                  <Mail className="w-6 h-6 text-primary" />
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  If{' '}
                  <span className="font-medium text-foreground">{email}</span>{' '}
                  is registered, a reset link is on its way.
                  Check your spam folder too.
                </p>
                <Button variant="outline" className="w-full" asChild>
                  <a href="/login">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to sign in
                  </a>
                </Button>
              </div>
            ) : (
              /* FORM STATE — default view */
              <form onSubmit={handleSubmit} className="space-y-4">
                {status === 'error' && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      Something went wrong. Please try again.
                    </AlertDescription>
                  </Alert>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="email">Email address</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="admin@infotech.local"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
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
                      Sending...
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4 mr-2" />
                      Send reset link
                    </>
                  )}
                </Button>

                <Button variant="ghost" className="w-full" asChild>
                  <a href="/login">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to sign in
                  </a>
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}