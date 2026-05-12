// src/pages/ActivityLogPage.tsx
import { useState, useEffect, useCallback } from 'react'
import {
  ShieldAlert, ShieldCheck, AlertTriangle, Info,
  Loader2, RefreshCw, Monitor, Search, X, Filter,
} from 'lucide-react'
import {
  Card, CardContent, CardHeader, CardTitle,
} from '@/components/ui/card'
import { Badge }     from '@/components/ui/badge'
import { Button }    from '@/components/ui/button'
import { Input }     from '@/components/ui/input'
import { Label }     from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { apiCall }   from '@/lib/apiClient'

// ── Types ──────────────────────────────────────────────────

interface LogUser {
  id:    number
  name:  string
  email: string
}

interface LogEntry {
  id:         number
  event:      string
  label:      string
  severity:   'error' | 'warning' | 'success' | 'info'
  properties: Record<string, string>
  ip_address: string | null
  user_agent: string
  user:       LogUser | null
  time_ago:   string
  created_at: string
}

interface Counts {
  error_count:   number
  success_count: number
  warning_count: number
  info_count:    number
  total_count:   number
}

interface ApiResponse {
  logs: {
    data:         LogEntry[]
    current_page: number
    last_page:    number
    total:        number
  }
  counts: Counts
}

interface Filters {
  severity: string   // 'all' | 'error' | 'warning' | 'success' | 'info'
  ip:       string
  date_from:string
  date_to:  string
}

// ── Severity config ─────────────────────────────────────────

const SEVERITY = {
  error: {
    icon:      <ShieldAlert   className="w-4 h-4" />,
    iconColor: 'text-red-600',
    iconBg:    'bg-red-50',
    badge:     'border-red-200 bg-red-50 text-red-700',
    tab:       'text-red-700 border-red-300 bg-red-50',
  },
  warning: {
    icon:      <AlertTriangle className="w-4 h-4" />,
    iconColor: 'text-amber-600',
    iconBg:    'bg-amber-50',
    badge:     'border-amber-200 bg-amber-50 text-amber-700',
    tab:       'text-amber-700 border-amber-300 bg-amber-50',
  },
  success: {
    icon:      <ShieldCheck   className="w-4 h-4" />,
    iconColor: 'text-emerald-600',
    iconBg:    'bg-emerald-50',
    badge:     'border-emerald-200 bg-emerald-50 text-emerald-700',
    tab:       'text-emerald-700 border-emerald-300 bg-emerald-50',
  },
  info: {
    icon:      <Info          className="w-4 h-4" />,
    iconColor: 'text-blue-600',
    iconBg:    'bg-blue-50',
    badge:     'border-blue-200 bg-blue-50 text-blue-700',
    tab:       'text-blue-700 border-blue-300 bg-blue-50',
  },
} as const

// ── Tab config ──────────────────────────────────────────────

const TABS = [
  { key: 'all',     label: 'All events',  countKey: 'total_count'   },
  { key: 'error',   label: 'Threats',     countKey: 'error_count'   },
  { key: 'warning', label: 'Warnings',    countKey: 'warning_count' },
  { key: 'success', label: 'Access',      countKey: 'success_count' },
  { key: 'info',    label: 'Actions',     countKey: 'info_count'    },
] as const

// ── Component ───────────────────────────────────────────────

export default function ActivityLogPage() {
  const [logs,          setLogs]          = useState<LogEntry[]>([])
  const [counts,        setCounts]        = useState<Counts | null>(null)
  const [page,          setPage]          = useState(1)
  const [lastPage,      setLastPage]      = useState(1)
  const [total,         setTotal]         = useState(0)
  const [isLoading,     setIsLoading]     = useState(true)
  const [isRefreshing,  setIsRefreshing]  = useState(false)
  const [error,         setError]         = useState('')
  const [showFilters,   setShowFilters]   = useState(false)

  // Active tab controls the severity filter
  const [activeTab, setActiveTab] = useState<string>('all')

  // Filter form state — separate from activeTab so user can
  // combine tab + additional filters (IP, date range)
  const [filters, setFilters] = useState<Filters>({
    severity:  '',
    ip:        '',
    date_from: '',
    date_to:   '',
  })

  // How many extra filters are active (excludes tab/severity)
  // Used to show a count badge on the Filter button
  const activeFilterCount = [
    filters.ip,
    filters.date_from,
    filters.date_to,
  ].filter(Boolean).length

  // ── Fetch ─────────────────────────────────────────────────

  // useCallback prevents fetchLogs from being recreated on every render
  // which would cause the useEffect to loop infinitely
  const fetchLogs = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true)
    else setIsLoading(true)
    setError('')

    // Build query string from current state
    // URLSearchParams handles encoding special characters in values
    const params = new URLSearchParams()
    params.set('page', String(page))

    // Active tab drives the severity filter
    if (activeTab !== 'all') params.set('severity', activeTab)

    // Additional filters — only add if they have a value
    if (filters.ip)        params.set('ip',        filters.ip)
    if (filters.date_from) params.set('date_from', filters.date_from)
    if (filters.date_to)   params.set('date_to',   filters.date_to)

    try {
      const data = await apiCall<ApiResponse>(
        `/api/admin/activity-logs?${params.toString()}`
      )
      setLogs(data.logs.data)
      setLastPage(data.logs.last_page)
      setTotal(data.logs.total)
      setCounts(data.counts)
    } catch {
      setError('Failed to load activity logs.')
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }, [page, activeTab, filters])

  // Re-fetch whenever page, tab, or filters change
  useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  // When switching tab or applying filters — always go back to page 1
  // Otherwise you'd be on page 3 of "all" and switch to "errors"
  // which might only have 1 page — showing nothing
  const handleTabChange = (tab: string) => {
    setActiveTab(tab)
    setPage(1)
  }

  const handleFilterChange = (key: keyof Filters, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }))
    setPage(1)
  }

  const clearFilters = () => {
    setFilters({ severity: '', ip: '', date_from: '', date_to: '' })
    setPage(1)
  }

  // ── Render ─────────────────────────────────────────────────

  return (
    <div className="space-y-5 max-w-4xl">

      {/* ── Page header ─────────────────────────── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Activity Log</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Complete audit trail.
            {counts && ` ${counts.total_count} total events recorded.`}
          </p>
        </div>

        <div className="flex gap-2">
          {/* Filter toggle button — shows count of active filters */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilters(v => !v)}
            className="gap-2"
          >
            <Filter className="w-4 h-4" />
            Filters
            {activeFilterCount > 0 && (
              <Badge className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                {activeFilterCount}
              </Badge>
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchLogs(true)}
            disabled={isRefreshing}
            className="gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* ── Filter panel — shown/hidden by toggle ── */}
      {showFilters && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

              {/* IP filter */}
              <div className="space-y-1.5">
                <Label htmlFor="ip-filter" className="text-xs">
                  IP address
                </Label>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    id="ip-filter"
                    placeholder="e.g. 41.234"
                    value={filters.ip}
                    onChange={e => handleFilterChange('ip', e.target.value)}
                    className="h-8 pl-8 text-sm"
                  />
                </div>
              </div>

              {/* Date from */}
              <div className="space-y-1.5">
                <Label htmlFor="date-from" className="text-xs">
                  From date
                </Label>
                <Input
                  id="date-from"
                  type="date"
                  value={filters.date_from}
                  onChange={e => handleFilterChange('date_from', e.target.value)}
                  className="h-8 text-sm"
                />
              </div>

              {/* Date to */}
              <div className="space-y-1.5">
                <Label htmlFor="date-to" className="text-xs">
                  To date
                </Label>
                <Input
                  id="date-to"
                  type="date"
                  value={filters.date_to}
                  onChange={e => handleFilterChange('date_to', e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
            </div>

            {/* Clear filters — only shown when filters are active */}
            {activeFilterCount > 0 && (
              <div className="mt-3 pt-3 border-t border-border">
                <button
                  onClick={clearFilters}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  Clear all filters
                </button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Severity tabs ────────────────────────── */}
      {/*
        Tabs act as quick filters.
        Each tab shows how many events are in that category.
        Clicking a tab resets to page 1 and filters by severity.
        The active tab gets a colored border on the bottom.
      */}
      <div className="flex gap-1 border-b border-border overflow-x-auto">
        {TABS.map(tab => {
          const count = counts
            ? counts[tab.countKey as keyof Counts]
            : 0
          const isActive = activeTab === tab.key

          return (
            <button
              key={tab.key}
              onClick={() => handleTabChange(tab.key)}
              className={`
                flex items-center gap-2 px-4 py-2.5 text-sm font-medium
                whitespace-nowrap border-b-2 transition-colors
                ${isActive
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
                }
              `}
            >
              {tab.label}
              {/* Count badge — shows how many events in this category */}
              {counts !== null && (
                <span className={`
                  text-xs px-1.5 py-0.5 rounded-full font-normal
                  ${isActive
                    ? 'bg-primary/10 text-primary'
                    : 'bg-muted text-muted-foreground'
                  }
                `}>
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* ── Error state ──────────────────────────── */}
      {error !== '' && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* ── Results summary ──────────────────────── */}
      {!isLoading && total > 0 && (
        <p className="text-xs text-muted-foreground">
          Showing {logs.length} of {total} events
          {activeTab !== 'all' && ` in "${TABS.find(t => t.key === activeTab)?.label}"`}
          {activeFilterCount > 0 && ` with ${activeFilterCount} filter${activeFilterCount > 1 ? 's' : ''} applied`}
        </p>
      )}

      {/* ── Log list ─────────────────────────────── */}
      <Card className="overflow-hidden">

        {/* Loading */}
        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm">Loading...</span>
          </div>
        )}

        {/* Empty */}
        {!isLoading && logs.length === 0 && (
          <div className="text-center py-16">
            <ShieldCheck className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm font-medium text-foreground">No events found</p>
            <p className="text-xs text-muted-foreground mt-1">
              Try changing the tab or clearing your filters.
            </p>
          </div>
        )}

        {/* Rows */}
        {!isLoading && logs.length > 0 && (
          <div>
            {logs.map((log, index) => {
              const sev = SEVERITY[log.severity]

              return (
                <div key={log.id}>
                  <div className="flex items-start gap-4 px-5 py-3.5">

                    {/* Icon */}
                    <div className={`
                      w-8 h-8 rounded-lg flex items-center justify-center
                      flex-shrink-0 mt-0.5 ${sev.iconBg}
                    `}>
                      <span className={sev.iconColor}>{sev.icon}</span>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-sm font-medium text-foreground">
                          {log.label}
                        </span>
                        <Badge
                          variant="outline"
                          className={`text-xs ${sev.badge}`}
                        >
                          {log.severity}
                        </Badge>
                      </div>

                      {/* User */}
                      <p className="text-xs text-muted-foreground">
                        {log.user ? (
                          <>
                            <span className="font-medium text-foreground">
                              {log.user.name}
                            </span>
                            {' · '}{log.user.email}
                          </>
                        ) : (
                          <span className="text-amber-600 font-medium">
                            Unauthenticated
                          </span>
                        )}
                      </p>

                      {/* Properties */}
                      {log.properties &&
                       Object.keys(log.properties).length > 0 && (
                        <p className="text-xs font-mono text-muted-foreground mt-0.5">
                          {Object.entries(log.properties)
                            .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
                            .join(' · ')}
                        </p>
                      )}

                      {/* IP + browser — bottom row */}
                      <div className="flex items-center gap-3 mt-1">
                        {log.ip_address && (
                          <span className="text-xs font-mono text-muted-foreground">
                            {log.ip_address}
                          </span>
                        )}
                        {log.user_agent && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Monitor className="w-3 h-3" />
                            {log.user_agent}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Timestamp — right aligned */}
                    <div className="text-right flex-shrink-0 space-y-0.5">
                      <p className="text-xs font-medium text-foreground">
                        {log.time_ago}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {log.created_at}
                      </p>
                    </div>

                  </div>
                  {index < logs.length - 1 && <Separator />}
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {/* ── Pagination ───────────────────────────── */}
      {lastPage > 1 && !isLoading && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {lastPage}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => p - 1)}
              disabled={page === 1}
            >
              Previous
            </Button>

            {/* Page number buttons — show up to 5 pages around current */}
            {Array.from({ length: lastPage }, (_, i) => i + 1)
              .filter(p =>
                p === 1 ||
                p === lastPage ||
                Math.abs(p - page) <= 1
              )
              .reduce<(number | 'gap')[]>((acc, p, i, arr) => {
                // Add '...' gap when page numbers skip
                if (i > 0 && p - (arr[i - 1] as number) > 1) {
                  acc.push('gap')
                }
                acc.push(p)
                return acc
              }, [])
              .map((p, i) =>
                p === 'gap' ? (
                  <span key={`gap-${i}`} className="px-2 text-muted-foreground self-center text-sm">
                    ...
                  </span>
                ) : (
                  <Button
                    key={p}
                    variant={page === p ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setPage(p as number)}
                    className="w-8 h-8 p-0"
                  >
                    {p}
                  </Button>
                )
              )
            }

            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => p + 1)}
              disabled={page === lastPage}
            >
              Next
            </Button>
          </div>
        </div>
      )}

    </div>
  )
}