// src/pages/TeamPage.tsx
import { useState, useEffect, type FormEvent } from 'react'
import {
  UserPlus, Mail, Loader2, CheckCircle2, Users,
  ShieldAlert, ShieldCheck, Clock, AlertTriangle,
  UserMinus, UserCheck, XCircle, RotateCcw,
} from 'lucide-react'
import { Button }    from '@/components/ui/button'
import { Input }     from '@/components/ui/input'
import { Label }     from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge }     from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Card, CardContent, CardDescription,
  CardHeader, CardTitle,
} from '@/components/ui/card'
import { getCsrfCookie, apiCall } from '@/lib/apiClient'
import { useGetIdentity } from '@refinedev/core'

// ── Types ──────────────────────────────────────────────────

interface AuthUser { id: number; name: string; email: string }

interface TeamMember {
  id:             number
  name:           string
  email:          string
  role:           string
  memberSince:    string
  isLocked:       boolean
  failedAttempts: number
  isRemoved:      boolean
  removedAt:      string | null
}

interface PendingInvite {
  id:        number
  email:     string
  expiresAt: string
  sentAt:    string
}

interface TeamData {
  members:        TeamMember[]
  removedMembers: TeamMember[]
  pendingInvites: PendingInvite[]
}

type InviteStatus = 'idle' | 'loading' | 'sent' | 'error'
type LoadStatus   = 'loading' | 'loaded' | 'error'

// ── Avatar helper ──────────────────────────────────────────
function avatarUrl(name: string): string {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=006ACC&color=fff&size=64`
}

// ── Confirm dialog ─────────────────────────────────────────
// Simple inline confirm — no external library needed
// We build our own so we understand every part of it
interface ConfirmState {
  open:    boolean
  title:   string
  message: string
  onConfirm: () => void
  variant: 'destructive' | 'default'
}

const DEFAULT_CONFIRM: ConfirmState = {
  open:      false,
  title:     '',
  message:   '',
  onConfirm: () => {},
  variant:   'default',
}

// ── Component ──────────────────────────────────────────────

export default function TeamPage() {
  const { data: currentUser } = useGetIdentity<AuthUser>()

  const [teamData,     setTeamData]     = useState<TeamData | null>(null)
  const [loadStatus,   setLoadStatus]   = useState<LoadStatus>('loading')
  const [actionLoading,setActionLoading]= useState<number | null>(null)
  const [email,        setEmail]        = useState('')
  const [inviteStatus, setInviteStatus] = useState<InviteStatus>('idle')
  const [errorMsg,     setErrorMsg]     = useState('')
  const [confirm,      setConfirm]      = useState<ConfirmState>(DEFAULT_CONFIRM)
  const [showRemoved,  setShowRemoved]  = useState(false)
  const [feedback,     setFeedback]     = useState('')

  useEffect(() => { fetchTeam() }, [])

  // ── Data fetching ──────────────────────────────────────────
  const fetchTeam = async () => {
    setLoadStatus('loading')
    try {
      const data = await apiCall<TeamData>('/api/admin/team')
      setTeamData(data)
      setLoadStatus('loaded')
    } catch {
      setLoadStatus('error')
    }
  }

  // ── Show temporary feedback message ───────────────────────
  // Optimistic UI concept: show result immediately in the UI,
  // don't wait for the next full data refresh to confirm it
  const showFeedback = (msg: string) => {
    setFeedback(msg)
    setTimeout(() => setFeedback(''), 3000)
  }

  // ── Invite ─────────────────────────────────────────────────
  const handleInvite = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorMsg('')
    setInviteStatus('loading')

    try {
      await getCsrfCookie()
      await apiCall('/api/admin/invite', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      setEmail('')
      setInviteStatus('sent')
      await fetchTeam()
      setTimeout(() => setInviteStatus('idle'), 3000)
    } catch (err: unknown) {
      const message = err instanceof Object && 'message' in err
        ? String((err as { message: unknown }).message)
        : 'Failed to send invite.'
      setErrorMsg(message)
      setInviteStatus('error')
    }
  }

  // ── Remove admin ───────────────────────────────────────────
  const handleRemove = (member: TeamMember) => {
    // Show confirm dialog before doing anything destructive.
    // The actual API call only happens when user clicks "Confirm".
    // This pattern prevents accidental clicks from causing damage.
    setConfirm({
      open:    true,
      variant: 'destructive',
      title:   `Remove ${member.name}?`,
      message: `${member.name} (${member.email}) will immediately lose access to the dashboard. Their activity history will be preserved. You can restore them later.`,
      onConfirm: async () => {
        setConfirm(DEFAULT_CONFIRM)
        setActionLoading(member.id)

        // Optimistic UI update:
        // Instead of waiting for server response + full refetch,
        // we immediately update the local state to reflect the change.
        // The UI feels instant. If the server fails, we roll back.
        setTeamData(prev => {
          if (!prev) return prev
          const removedMember = {
            ...member,
            isRemoved: true,
            removedAt: new Date().toLocaleDateString('en-US', {
              month: 'short', day: '2-digit', year: 'numeric'
            }),
          }
          return {
            ...prev,
            // Remove from active members list
            members: prev.members.filter(m => m.id !== member.id),
            // Add to removed members list
            removedMembers: [removedMember, ...prev.removedMembers],
          }
        })

        try {
          await getCsrfCookie()
          await apiCall(`/api/admin/team/${member.id}/remove`, {
            method: 'POST',
          })
          showFeedback(`${member.name} has been removed.`)
        } catch (err: unknown) {
          // Server failed — ROLL BACK the optimistic update
          // We refetch the real data from the server to restore truth
          const message = err instanceof Object && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Failed to remove admin.'
          showFeedback(message)
          await fetchTeam()   // rollback: refetch real state
        } finally {
          setActionLoading(null)
        }
      },
    })
  }

  // ── Restore admin ──────────────────────────────────────────
  const handleRestore = (member: TeamMember) => {
    setConfirm({
      open:    true,
      variant: 'default',
      title:   `Restore ${member.name}?`,
      message: `${member.name} (${member.email}) will regain full access to the dashboard immediately.`,
      onConfirm: async () => {
        setConfirm(DEFAULT_CONFIRM)
        setActionLoading(member.id)

        // Optimistic update — move from removed back to active
        setTeamData(prev => {
          if (!prev) return prev
          const restoredMember = {
            ...member,
            isRemoved:      false,
            removedAt:      null,
            isLocked:       false,
            failedAttempts: 0,
          }
          return {
            ...prev,
            members:        [...prev.members, restoredMember],
            removedMembers: prev.removedMembers.filter(m => m.id !== member.id),
          }
        })

        try {
          await getCsrfCookie()
          await apiCall(`/api/admin/team/${member.id}/restore`, {
            method: 'POST',
          })
          showFeedback(`${member.name} has been restored.`)
        } catch (err: unknown) {
          const message = err instanceof Object && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Failed to restore admin.'
          showFeedback(message)
          await fetchTeam()   // rollback on failure
        } finally {
          setActionLoading(null)
        }
      },
    })
  }

  // ── Revoke invite ──────────────────────────────────────────
  const handleRevoke = (invite: PendingInvite) => {
    setConfirm({
      open:    true,
      variant: 'destructive',
      title:   'Revoke invite?',
      message: `The invite link sent to ${invite.email} will be permanently disabled. They will not be able to create an account using that link.`,
      onConfirm: async () => {
        setConfirm(DEFAULT_CONFIRM)
        setActionLoading(invite.id)

        // Optimistic update — remove invite from list immediately
        setTeamData(prev => prev ? {
          ...prev,
          pendingInvites: prev.pendingInvites.filter(i => i.id !== invite.id),
        } : prev)

        try {
          await getCsrfCookie()
          await apiCall(`/api/admin/team/invites/${invite.id}/revoke`, {
            method: 'DELETE',
          })
          showFeedback(`Invite for ${invite.email} revoked.`)
        } catch (err: unknown) {
          const message = err instanceof Object && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Failed to revoke invite.'
          showFeedback(message)
          await fetchTeam()   // rollback
        } finally {
          setActionLoading(null)
        }
      },
    })
  }

  // ── Render ─────────────────────────────────────────────────

  return (
    <div className="space-y-6 max-w-3xl">

      {/* ── Confirm dialog ───────────────────────── */}
      {/*
        We build a simple inline confirm dialog instead of using
        a library. It renders as an overlay on top of the page.
        The user must explicitly confirm before any destructive action runs.
      */}
      {confirm.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-background border border-border rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <div>
              <h3 className="font-semibold text-foreground">{confirm.title}</h3>
              <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
                {confirm.message}
              </p>
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirm(DEFAULT_CONFIRM)}
              >
                Cancel
              </Button>
              <Button
                variant={confirm.variant}
                size="sm"
                onClick={confirm.onConfirm}
              >
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Team Members</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage admin access to the Infotech+ dashboard.
        </p>
      </div>

      {/* Global feedback toast */}
      {feedback !== '' && (
        <Alert className="border-blue-200 bg-blue-50 text-blue-800">
          <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
          <AlertDescription className="ml-2">{feedback}</AlertDescription>
        </Alert>
      )}

      {/* ── Invite form ─────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-primary" />
            <CardTitle className="text-lg">Invite a new admin</CardTitle>
          </div>
          <CardDescription>
            A secure one-time link valid for 24 hours will be sent.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {inviteStatus === 'error' && errorMsg !== '' && (
            <Alert variant="destructive">
              <AlertDescription>{errorMsg}</AlertDescription>
            </Alert>
          )}
          {inviteStatus === 'sent' && (
            <Alert className="border-green-200 bg-green-50 text-green-800">
              <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
              <AlertDescription className="ml-2">
                Invite sent successfully.
              </AlertDescription>
            </Alert>
          )}
          <form onSubmit={handleInvite} className="flex gap-3">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="invite-email">Email address</Label>
              <Input
                id="invite-email"
                type="email"
                required
                placeholder="colleague@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                disabled={inviteStatus === 'loading'}
              />
            </div>
            <div className="flex items-end">
              <Button
                type="submit"
                disabled={inviteStatus === 'loading'}
                className="gap-2"
              >
                {inviteStatus === 'loading'
                  ? <><Loader2 className="w-4 h-4 animate-spin" />Sending...</>
                  : <><Mail className="w-4 h-4" />Send invite</>
                }
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* ── Active members ───────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            <CardTitle className="text-lg">
              Active admins
              {teamData && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  ({teamData.members.length})
                </span>
              )}
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          {loadStatus === 'loading' && (
            <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm">Loading...</span>
            </div>
          )}
          {loadStatus === 'error' && (
            <Alert variant="destructive">
              <AlertDescription>
                Failed to load.{' '}
                <button onClick={fetchTeam} className="underline">Retry</button>
              </AlertDescription>
            </Alert>
          )}
          {loadStatus === 'loaded' && teamData && (
            <div className="space-y-1">
              {teamData.members.map((member, index) => (
                <div key={member.id}>
                  <div className="flex items-center gap-4 py-3">
                    <img
                      src={avatarUrl(member.name)}
                      alt={member.name}
                      className="w-10 h-10 rounded-lg flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground truncate">
                          {member.name}
                          {/*
                            Show "You" badge next to the current user.
                            Helps the admin identify themselves at a glance.
                            Also prevents confusion when the Remove button
                            is disabled for their own account.
                          */}
                          {currentUser?.id === member.id && (
                            <span className="ml-1.5 text-xs text-muted-foreground font-normal">
                              (you)
                            </span>
                          )}
                        </p>
                        <Badge variant="secondary" className="text-xs">
                          {member.role}
                        </Badge>
                        {member.isLocked && (
                          <Badge variant="destructive" className="text-xs gap-1">
                            <ShieldAlert className="w-3 h-3" />
                            Locked
                          </Badge>
                        )}
                        {!member.isLocked && member.failedAttempts > 0 && (
                          <Badge
                            variant="outline"
                            className="text-xs gap-1 border-amber-300 text-amber-700 bg-amber-50"
                          >
                            <AlertTriangle className="w-3 h-3" />
                            {member.failedAttempts} failed
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {member.email} · Since {member.memberSince}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      {member.isLocked
                        ? <ShieldAlert className="w-5 h-5 text-destructive" />
                        : <ShieldCheck className="w-5 h-5 text-emerald-500" />
                      }
                      {/*
                        Remove button is disabled for the current user.
                        The backend also enforces this via the Policy —
                        this is just a UX hint so they don't even try.
                        Both client AND server check the same rule.
                      */}
                      {currentUser?.id !== member.id && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemove(member)}
                          disabled={actionLoading === member.id}
                          className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1.5"
                        >
                          {actionLoading === member.id
                            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            : <UserMinus className="w-3.5 h-3.5" />
                          }
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                  {index < teamData.members.length - 1 && <Separator />}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Pending invites ──────────────────────── */}
      {loadStatus === 'loaded' &&
       teamData &&
       teamData.pendingInvites.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-500" />
              <CardTitle className="text-lg">
                Pending invites
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  ({teamData.pendingInvites.length})
                </span>
              </CardTitle>
            </div>
            <CardDescription>
              These people were invited but haven't accepted yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              {teamData.pendingInvites.map((invite, index) => (
                <div key={invite.id}>
                  <div className="flex items-center gap-4 py-3">
                    <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                      <Mail className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {invite.email}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Invited {invite.sentAt} · Expires {invite.expiresAt}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Badge
                        variant="outline"
                        className="text-xs border-amber-300 text-amber-700 bg-amber-50"
                      >
                        Pending
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRevoke(invite)}
                        disabled={actionLoading === invite.id}
                        className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1.5"
                      >
                        {actionLoading === invite.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <XCircle className="w-3.5 h-3.5" />
                        }
                        Revoke
                      </Button>
                    </div>
                  </div>
                  {index < teamData.pendingInvites.length - 1 && <Separator />}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Removed admins (collapsible) ─────────── */}
      {loadStatus === 'loaded' &&
       teamData &&
       teamData.removedMembers.length > 0 && (
        <Card>
          <CardHeader>
            <button
              onClick={() => setShowRemoved(v => !v)}
              className="flex items-center justify-between w-full text-left"
            >
              <div className="flex items-center gap-2">
                <UserMinus className="w-5 h-5 text-muted-foreground" />
                <CardTitle className="text-lg text-muted-foreground">
                  Removed admins
                  <span className="ml-2 text-sm font-normal">
                    ({teamData.removedMembers.length})
                  </span>
                </CardTitle>
              </div>
              {/*
                Chevron rotates when section is open.
                CSS transition makes it smooth.
              */}
              <span
                className="text-muted-foreground text-xs transition-transform duration-200"
                style={{ transform: showRemoved ? 'rotate(180deg)' : 'none' }}
              >
                ▼
              </span>
            </button>
            <CardDescription>
              These accounts are disabled. Click to expand and restore if needed.
            </CardDescription>
          </CardHeader>

          {showRemoved && (
            <CardContent>
              <div className="space-y-1">
                {teamData.removedMembers.map((member, index) => (
                  <div key={member.id}>
                    <div className="flex items-center gap-4 py-3 opacity-60">
                      <img
                        src={avatarUrl(member.name)}
                        alt={member.name}
                        className="w-10 h-10 rounded-lg flex-shrink-0 grayscale"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-foreground line-through truncate">
                            {member.name}
                          </p>
                          <Badge variant="outline" className="text-xs">
                            Removed
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {member.email} · Removed {member.removedAt}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRestore(member)}
                        disabled={actionLoading === member.id}
                        className="gap-1.5 flex-shrink-0 opacity-100"
                      >
                        {actionLoading === member.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <RotateCcw className="w-3.5 h-3.5" />
                        }
                        Restore
                      </Button>
                    </div>
                    {index < teamData.removedMembers.length - 1 && <Separator />}
                  </div>
                ))}
              </div>
            </CardContent>
          )}
        </Card>
      )}

    </div>
  )
}