// src/pages/SecurityPage.tsx
import { useState, useEffect } from 'react'
import {
    Shield, ShieldOff, ShieldCheck, Mail, Smartphone,
    Loader2, Copy, Eye, EyeOff, AlertTriangle, RotateCcw, CheckCircle2,
} from 'lucide-react'
import {
    Card, CardContent, CardDescription,
    CardHeader, CardTitle,
} from '@/components/ui/card'
import { Button }    from '@/components/ui/button'
import { Input }     from '@/components/ui/input'
import { Label }     from '@/components/ui/label'
import { Badge }     from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { getCsrfCookie, apiCall } from '@/lib/apiClient'

// ── Types ──────────────────────────────────────────────────────

interface SetupData {
    qr_code: string
    secret:  string
    message: string
}

interface ConfirmData {
    message:                string
    backup_codes:           string[]
    backup_codes_formatted: string[]
}

type TwoFactorStatus = 'none' | 'email' | 'totp'
type SetupStep = 'choose' | 'totp_scan' | 'totp_confirm' | 'backup_codes' | 'done'

export default function SecurityPage() {
    const [status,      setStatus]      = useState<TwoFactorStatus>('none')
    const [setupStep,   setSetupStep]   = useState<SetupStep>('choose')
    const [setupData,   setSetupData]   = useState<SetupData | null>(null)
    const [backupCodes, setBackupCodes] = useState<string[]>([])
    const [confirmCode, setConfirmCode] = useState('')  // for TOTP setup confirm
    const [regenCode,   setRegenCode]   = useState('')  // for regenerate backup codes
    const [showSecret,  setShowSecret]  = useState(false)
    const [loading,     setLoading]     = useState(false)
    const [msg,         setMsg]         = useState('')
    const [error,       setError]       = useState('')
    const [copied,      setCopied]      = useState(false)

    // Load current 2FA status from stored user data
    useEffect(() => {
        const raw = localStorage.getItem('auth_user')
        if (!raw) return
        const user = JSON.parse(raw)
        if (user.two_factor_enabled) {
            setStatus(user.two_factor_method ?? 'email')
            setSetupStep('done')
        }
    }, [])

    // ── Helpers ────────────────────────────────────────────────

    const extractMsg = (err: unknown): string =>
        err instanceof Object && 'message' in err
            ? String((err as Record<string, unknown>).message)
            : 'Something went wrong. Please try again.'

    const updateLocalUser = (updates: Record<string, unknown>) => {
        const raw = localStorage.getItem('auth_user')
        if (!raw) return
        localStorage.setItem('auth_user', JSON.stringify({
            ...JSON.parse(raw), ...updates,
        }))
    }

    const showSuccess = (message: string) => {
        setMsg(message)
        setError('')
    }

    const showError = (message: string) => {
        setError(message)
        setMsg('')
    }

    // ── Enable email 2FA ───────────────────────────────────────

    const handleEnableEmail = async () => {
        setLoading(true)
        setError('')
        try {
            await getCsrfCookie()
            await apiCall('/api/auth/two-factor/enable', {
                method: 'POST',
                body: JSON.stringify({ method: 'email' }),
            })
            setStatus('email')
            setSetupStep('done')
            showSuccess('Email 2FA enabled. Your next login will require a verification code.')
            updateLocalUser({ two_factor_enabled: true, two_factor_method: 'email' })
        } catch (err: unknown) {
            showError(extractMsg(err))
        } finally {
            setLoading(false)
        }
    }

    // ── Start TOTP setup ───────────────────────────────────────

    const handleStartTotp = async () => {
        setLoading(true)
        setError('')
        try {
            await getCsrfCookie()
            const data = await apiCall<SetupData>(
                '/api/auth/two-factor/totp/setup'
            )
            setSetupData(data)
            setSetupStep('totp_scan')
        } catch (err: unknown) {
            showError(extractMsg(err))
        } finally {
            setLoading(false)
        }
    }

    // ── Confirm TOTP setup ─────────────────────────────────────

    const handleConfirmTotp = async () => {
        if (confirmCode.length !== 6) return
        setLoading(true)
        setError('')
        try {
            await getCsrfCookie()
            const data = await apiCall<ConfirmData>(
                '/api/auth/two-factor/totp/confirm',
                {
                    method: 'POST',
                    body: JSON.stringify({ code: confirmCode }),
                }
            )
            setBackupCodes(data.backup_codes_formatted)
            setConfirmCode('')
            setSetupStep('backup_codes')
            updateLocalUser({ two_factor_enabled: true, two_factor_method: 'totp' })
        } catch (err: unknown) {
            showError(extractMsg(err))
            setConfirmCode('')
        } finally {
            setLoading(false)
        }
    }

    // ── Regenerate backup codes ────────────────────────────────

    const handleRegenerateBackupCodes = async () => {
        if (regenCode.length !== 6) return
        setLoading(true)
        setError('')
        try {
            await getCsrfCookie()
            const data = await apiCall<{
                message:                string
                backup_codes_formatted: string[]
            }>('/api/auth/two-factor/backup-codes/regenerate', {
                method: 'POST',
                body: JSON.stringify({ code: regenCode }),
            })
            setBackupCodes(data.backup_codes_formatted)
            setRegenCode('')
            // Show the backup codes screen so admin can save them
            setSetupStep('backup_codes')
        } catch (err: unknown) {
            showError(extractMsg(err))
            setRegenCode('')
        } finally {
            setLoading(false)
        }
    }

    // ── Disable 2FA ────────────────────────────────────────────

    const handleDisable = async () => {
        setLoading(true)
        setError('')
        try {
            await getCsrfCookie()
            await apiCall('/api/auth/two-factor/disable', { method: 'POST' })
            setStatus('none')
            setSetupStep('choose')
            setRegenCode('')
            setConfirmCode('')
            showSuccess('2FA has been disabled.')
            updateLocalUser({ two_factor_enabled: false, two_factor_method: null })
        } catch (err: unknown) {
            showError(extractMsg(err))
        } finally {
            setLoading(false)
        }
    }

    // ── Copy backup codes ──────────────────────────────────────

    const handleCopy = () => {
        navigator.clipboard.writeText(backupCodes.join('\n'))
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
    }

    // ── Render ─────────────────────────────────────────────────

    return (
        <div className="space-y-6 max-w-2xl">

            {/* Page header */}
            <div>
                <h1 className="text-2xl font-bold text-foreground">
                    Security Settings
                </h1>
                <p className="text-sm text-muted-foreground mt-0.5">
                    Manage two-factor authentication for your account.
                </p>
            </div>

            {/* Success message */}
            {msg !== '' && (
                <Alert className="border-green-200 bg-green-50 text-green-800">
                    <ShieldCheck className="w-4 h-4 text-green-600 shrink-0" />
                    <AlertDescription className="ml-2">{msg}</AlertDescription>
                </Alert>
            )}

            {/* Error message */}
            {error !== '' && (
                <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            {/* ── Main card ───────────────────────────────────── */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                            <Shield className="w-5 h-5 text-primary" />
                            <CardTitle className="text-lg">
                                Two-Factor Authentication
                            </CardTitle>
                        </div>
                        {/* Status badge */}
                        {status === 'none' && (
                            <Badge variant="outline" className="text-xs">
                                Not enabled
                            </Badge>
                        )}
                        {status === 'email' && (
                            <Badge className="text-xs bg-blue-600 text-white">
                                Email OTP active
                            </Badge>
                        )}
                        {status === 'totp' && (
                            <Badge className="text-xs bg-emerald-600 text-white">
                                Authenticator App active
                            </Badge>
                        )}
                    </div>
                    <CardDescription>
                        {status === 'none' && 'Choose a 2FA method to add an extra layer of protection.'}
                        {status === 'email' && 'A verification code is sent to your email on every login.'}
                        {status === 'totp'  && 'Your authenticator app generates a new code every 30 seconds.'}
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-6">

                    {/* ══ STEP: choose method ═══════════════════════ */}
                    {setupStep === 'choose' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                            {/* Email OTP */}
                            <div className="border border-border rounded-xl p-5 space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                                        <Mail className="w-5 h-5 text-blue-600" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-foreground">
                                            Email OTP
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Code sent to your inbox
                                        </p>
                                    </div>
                                </div>
                                <ul className="space-y-1 text-xs text-muted-foreground">
                                    <li className="flex items-center gap-1.5">
                                        <span className="text-emerald-500">✓</span>
                                        No extra app needed
                                    </li>
                                    <li className="flex items-center gap-1.5">
                                        <span className="text-emerald-500">✓</span>
                                        Quick to set up
                                    </li>
                                    <li className="flex items-center gap-1.5">
                                        <span className="text-red-400">✗</span>
                                        Needs email access
                                    </li>
                                </ul>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="w-full"
                                    onClick={handleEnableEmail}
                                    disabled={loading}
                                >
                                    {loading
                                        ? <Loader2 className="w-4 h-4 animate-spin" />
                                        : 'Enable Email OTP'
                                    }
                                </Button>
                            </div>

                            {/* Authenticator App */}
                            <div className="border-2 border-primary/30 rounded-xl p-5 space-y-4 bg-primary/5">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                                        <Smartphone className="w-5 h-5 text-primary" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-foreground">
                                            Authenticator App
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Google Authenticator, Authy
                                        </p>
                                    </div>
                                </div>
                                <ul className="space-y-1 text-xs text-muted-foreground">
                                    <li className="flex items-center gap-1.5">
                                        <span className="text-emerald-500">✓</span>
                                        Works offline
                                    </li>
                                    <li className="flex items-center gap-1.5">
                                        <span className="text-emerald-500">✓</span>
                                        Code changes every 30s
                                    </li>
                                    <li className="flex items-center gap-1.5">
                                        <span className="text-emerald-500">✓</span>
                                        Most secure option
                                    </li>
                                </ul>
                                <Button
                                    size="sm"
                                    className="w-full"
                                    onClick={handleStartTotp}
                                    disabled={loading}
                                >
                                    {loading
                                        ? <Loader2 className="w-4 h-4 animate-spin" />
                                        : 'Set up Authenticator'
                                    }
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* ══ STEP: scan QR code ════════════════════════ */}
                    {setupStep === 'totp_scan' && setupData && (
                        <div className="space-y-5">
                            <Alert>
                                <Smartphone className="w-4 h-4 shrink-0" />
                                <AlertDescription className="ml-2">
                                    Open <strong>Google Authenticator</strong> or{' '}
                                    <strong>Authy</strong> on your phone.
                                    Tap <strong>"+"</strong> then{' '}
                                    <strong>"Scan QR code"</strong> and point your camera below.
                                </AlertDescription>
                            </Alert>

                            {/* QR code */}
                            <div className="flex justify-center">
                                <div className="p-4 bg-white border border-border rounded-2xl inline-block shadow-sm">
                                    <img
                                        src={`data:image/svg+xml;base64,${setupData.qr_code}`}
                                        alt="Scan this QR code with your authenticator app"
                                        className="w-52 h-52"
                                    />
                                </div>
                            </div>

                            {/* Manual secret entry */}
                            <div className="rounded-xl border border-border p-4 space-y-2">
                                <p className="text-xs font-medium text-foreground">
                                    Can't scan? Enter this key manually in your app:
                                </p>
                                <div className="flex items-center gap-2 bg-muted rounded-lg px-3 py-2">
                                    <code className="flex-1 text-xs font-mono break-all">
                                        {showSecret ? setupData.secret : '•'.repeat(setupData.secret.length)}
                                    </code>
                                    <button
                                        type="button"
                                        onClick={() => setShowSecret(v => !v)}
                                        className="text-muted-foreground hover:text-foreground shrink-0"
                                        aria-label={showSecret ? 'Hide secret' : 'Show secret'}
                                    >
                                        {showSecret
                                            ? <EyeOff className="w-3.5 h-3.5" />
                                            : <Eye    className="w-3.5 h-3.5" />
                                        }
                                    </button>
                                </div>
                            </div>

                            <Button className="w-full" onClick={() => setSetupStep('totp_confirm')}>
                                I've scanned the QR code — next step →
                            </Button>

                            <Button
                                variant="ghost"
                                className="w-full text-muted-foreground"
                                onClick={() => setSetupStep('choose')}
                            >
                                ← Back
                            </Button>
                        </div>
                    )}

                    {/* ══ STEP: confirm first code ══════════════════ */}
                    {setupStep === 'totp_confirm' && (
                        <div className="space-y-5">
                            <Alert>
                                <AlertDescription>
                                    Your authenticator app is now showing a 6-digit code
                                    for Infotech+. Enter it below to confirm the setup worked.
                                </AlertDescription>
                            </Alert>

                            <div className="space-y-2">
                                <Label htmlFor="confirm-code">
                                    6-digit code from your app
                                </Label>
                                <Input
                                    id="confirm-code"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    // Clear placeholder — just show empty input
                                    // User knows to look at their app for the code
                                    placeholder="Enter code from app"
                                    value={confirmCode}
                                    onChange={e =>
                                        setConfirmCode(e.target.value.replace(/\D/g, ''))
                                    }
                                    disabled={loading}
                                    className="text-center text-2xl tracking-[0.5em] font-mono h-14"
                                    autoComplete="one-time-code"
                                    autoFocus
                                />
                                <p className="text-xs text-muted-foreground text-center">
                                    The code changes every 30 seconds — type it quickly
                                </p>
                            </div>

                            <Button
                                className="w-full"
                                onClick={handleConfirmTotp}
                                disabled={loading || confirmCode.length !== 6}
                            >
                                {loading
                                    ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Confirming...</>
                                    : 'Confirm and enable 2FA'
                                }
                            </Button>

                            <Button
                                variant="ghost"
                                className="w-full text-muted-foreground"
                                onClick={() => {
                                    setConfirmCode('')
                                    setSetupStep('totp_scan')
                                }}
                            >
                                ← Back to QR code
                            </Button>
                        </div>
                    )}

                    {/* ══ STEP: show backup codes ═══════════════════ */}
                    {setupStep === 'backup_codes' && (
                        <div className="space-y-5">
                            <Alert className="border-amber-200 bg-amber-50">
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                <AlertDescription className="ml-2 text-amber-800">
                                    <strong>Save these backup codes now.</strong>{' '}
                                    They will never be shown again. Each code can only
                                    be used once if you lose access to your phone.
                                </AlertDescription>
                            </Alert>

                            {/* Codes grid */}
                            <div className="grid grid-cols-2 gap-2 p-4 bg-muted rounded-xl">
                                {backupCodes.map((code, i) => (
                                    <code
                                        key={i}
                                        className="text-sm font-mono text-center py-2 px-3 bg-background rounded-lg border border-border text-foreground"
                                    >
                                        {code}
                                    </code>
                                ))}
                            </div>

                            <Button
                                variant="outline"
                                className="w-full gap-2"
                                onClick={handleCopy}
                            >
                                {copied
                                    ? <><CheckCircle2 className="w-4 h-4 text-emerald-500" />Copied!</>
                                    : <><Copy className="w-4 h-4" />Copy all codes</>
                                }
                            </Button>

                            <Button
                                className="w-full"
                                onClick={() => {
                                    setStatus('totp')
                                    setSetupStep('done')
                                    showSuccess('TOTP 2FA is now active on your account.')
                                }}
                            >
                                I've saved my backup codes — finish setup →
                            </Button>
                        </div>
                    )}

                    {/* ══ STEP: done — 2FA is active ════════════════ */}
                    {setupStep === 'done' && (
                        <div className="space-y-5">

                            {/* Active status banner */}
                            <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                                <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" />
                                <div>
                                    <p className="text-sm font-medium text-emerald-900">
                                        2FA is active on your account
                                    </p>
                                    <p className="text-xs text-emerald-700 mt-0.5">
                                        {status === 'email'
                                            ? 'A code will be sent to your email on every login.'
                                            : 'Open your authenticator app for the current code on every login.'
                                        }
                                    </p>
                                </div>
                            </div>

                            {/* Regenerate backup codes — only for TOTP */}
                            {status === 'totp' && (
                                <>
                                    <Separator />
                                    <div className="space-y-3">
                                        <div>
                                            <p className="text-sm font-medium text-foreground">
                                                Backup codes
                                            </p>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Lost your backup codes? Generate a new set using
                                                your current authenticator app code.
                                                Your old codes will be permanently invalidated.
                                            </p>
                                        </div>

                                        <div className="flex gap-2 items-end">
                                            <div className="flex-1 space-y-1.5">
                                                <Label
                                                    htmlFor="regen-code"
                                                    className="text-xs text-muted-foreground"
                                                >
                                                    Current code from your authenticator app
                                                </Label>
                                                <Input
                                                    id="regen-code"
                                                    type="text"
                                                    inputMode="numeric"
                                                    maxLength={6}
                                                    // Descriptive placeholder — no fake digits
                                                    placeholder="6-digit app code"
                                                    value={regenCode}
                                                    onChange={e =>
                                                        setRegenCode(e.target.value.replace(/\D/g, ''))
                                                    }
                                                    disabled={loading}
                                                    className="text-center font-mono tracking-widest h-10"
                                                />
                                            </div>
                                            <Button
                                                variant="outline"
                                                onClick={handleRegenerateBackupCodes}
                                                disabled={loading || regenCode.length !== 6}
                                                className="gap-2 h-10 shrink-0"
                                            >
                                                {loading
                                                    ? <Loader2 className="w-4 h-4 animate-spin" />
                                                    : <RotateCcw className="w-4 h-4" />
                                                }
                                                Regenerate
                                            </Button>
                                        </div>
                                    </div>
                                </>
                            )}

                            <Separator />

                            {/* Disable 2FA */}
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <p className="text-sm font-medium text-foreground">
                                        Disable 2FA
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        Remove 2FA protection from your account.
                                        Not recommended.
                                    </p>
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleDisable}
                                    disabled={loading}
                                    className="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 shrink-0"
                                >
                                    {loading
                                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        : <ShieldOff className="w-3.5 h-3.5" />
                                    }
                                    Disable 2FA
                                </Button>
                            </div>

                        </div>
                    )}

                </CardContent>
            </Card>
        </div>
    )
}