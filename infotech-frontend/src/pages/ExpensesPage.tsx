// src/pages/ExpensesPage.tsx
import { useState, useMemo } from 'react'
import {
  Plus, Pencil, Trash2, Search, Loader2,
  Filter, X, TrendingDown, ChevronLeft, ChevronRight,
} from 'lucide-react'
import { Button }  from '@/components/ui/button'
import { Input }   from '@/components/ui/input'
import { Label }   from '@/components/ui/label'
import { Badge }   from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select'
import PageShell  from '@/components/PageShell'
import { useApi } from '@/hooks/useApi'
import { getCsrfCookie, apiCall } from '@/lib/apiClient'

// ── Types ──────────────────────────────────────────────────────

interface Expense {
  id:            number
  category:      string
  categoryLabel: string
  description:   string
  amount:        number
  reference:     string | null
  notes:         string | null
  spent_at:      string
  spent_at_raw:  string
  recorded_by:   string
}

interface ApiResponse {
  expenses: { data: Expense[]; current_page: number; last_page: number; total: number }
  total:    number
}

// ── Categories ─────────────────────────────────────────────────

const CATEGORIES = [
  { value: 'utilities',   label: 'Charges (eau, électricité, internet)' },
  { value: 'rent',        label: 'Loyer' },
  { value: 'supplies',    label: 'Fournitures' },
  { value: 'equipment',   label: 'Équipement' },
  { value: 'salary',      label: 'Salaire' },
  { value: 'transport',   label: 'Transport' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'other',       label: 'Autre' },
]

const CATEGORY_COLORS: Record<string, string> = {
  utilities:   'border-blue-200 text-blue-700 bg-blue-50',
  rent:        'border-purple-200 text-purple-700 bg-purple-50',
  supplies:    'border-amber-200 text-amber-700 bg-amber-50',
  equipment:   'border-emerald-200 text-emerald-700 bg-emerald-50',
  salary:      'border-pink-200 text-pink-700 bg-pink-50',
  transport:   'border-orange-200 text-orange-700 bg-orange-50',
  maintenance: 'border-red-200 text-red-700 bg-red-50',
  other:       'border-gray-200 text-gray-700 bg-gray-50',
}

// ── Component ──────────────────────────────────────────────────

export default function ExpensesPage() {
  const [search,      setSearch]      = useState('')
  const [catFilter,   setCatFilter]   = useState('all')
  const [dateFrom,    setDateFrom]    = useState('')
  const [dateTo,      setDateTo]      = useState('')
  const [showFilter,  setShowFilter]  = useState(false)
  const [page,        setPage]        = useState(1)
  const [formOpen,    setFormOpen]    = useState(false)
  const [editTarget,  setEditTarget]  = useState<Expense | undefined>()
  const [actionId,    setActionId]    = useState<number | null>(null)

  // Form state
  const [category,    setCategory]    = useState('utilities')
  const [description, setDescription] = useState('')
  const [amount,      setAmount]      = useState('')
  const [reference,   setReference]   = useState('')
  const [notes,       setNotes]       = useState('')
  const [spentAt,     setSpentAt]     = useState(
    new Date().toISOString().split('T')[0]  // default to today
  )
  const [formLoad,    setFormLoad]    = useState(false)
  const [formErr,     setFormErr]     = useState('')

  const params = useMemo(() => ({
    search,
    category:  catFilter === 'all' ? '' : catFilter,
    date_from: dateFrom,
    date_to:   dateTo,
    page:      String(page),
  }), [search, catFilter, dateFrom, dateTo, page])

  const { data, isLoading, error, refetch } = useApi<ApiResponse>(
    '/api/expenses', params
  )

  const expenses   = data?.expenses.data    ?? []
  const lastPage   = data?.expenses.last_page ?? 1
  const totalCount = data?.expenses.total     ?? 0
  const totalAmount= data?.total              ?? 0

  const activeFilterCount = [
    catFilter !== 'all' ? catFilter : '',
    dateFrom,
    dateTo,
  ].filter(Boolean).length

  // ── Open form ──────────────────────────────────────────────────
  const openCreate = () => {
    setEditTarget(undefined)
    setCategory('utilities'); setDescription(''); setAmount('')
    setReference(''); setNotes('')
    setSpentAt(new Date().toISOString().split('T')[0])
    setFormErr('')
    setFormOpen(true)
  }

  const openEdit = (expense: Expense) => {
    setEditTarget(expense)
    setCategory(expense.category)
    setDescription(expense.description)
    setAmount(String(expense.amount))
    setReference(expense.reference ?? '')
    setNotes(expense.notes ?? '')
    setSpentAt(expense.spent_at_raw)
    setFormErr('')
    setFormOpen(true)
  }

  // ── Submit form ────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormLoad(true)
    setFormErr('')

    try {
      await getCsrfCookie()
      const payload = {
        category,
        description,
        amount:    parseFloat(amount),
        reference: reference || null,
        notes:     notes     || null,
        spent_at:  spentAt,
      }

      if (editTarget?.id) {
        await apiCall(`/api/expenses/${editTarget.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await apiCall('/api/expenses', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }

      refetch()
      setFormOpen(false)
    } catch (err: unknown) {
      const msg = err instanceof Object && 'message' in err
        ? String((err as Record<string, unknown>).message)
        : 'Erreur.'
      setFormErr(msg)
    } finally {
      setFormLoad(false)
    }
  }

  // ── Delete ─────────────────────────────────────────────────────
  const handleDelete = async (expense: Expense) => {
    if (!confirm(`Supprimer "${expense.description}" ?`)) return
    setActionId(expense.id)
    try {
      await getCsrfCookie()
      await apiCall(`/api/expenses/${expense.id}`, { method: 'DELETE' })
      refetch()
    } catch {
    } finally {
      setActionId(null)
    }
  }

  return (
    <PageShell
      title="Dépenses"
      description="Suivez toutes vos dépenses professionnelles."
      action={
        <Button onClick={openCreate} className="gap-2">
          <Plus className="w-4 h-4" />
          Nouvelle dépense
        </Button>
      }
    >
      {/* ── Total card ──────────────────────────────────────── */}
      <Card className="border-red-200 bg-red-50/50">
        <CardContent className="flex items-center justify-between pt-4 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-red-100 flex items-center justify-center">
              <TrendingDown className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">
                Total dépenses
                {(dateFrom || dateTo) && ' (période filtrée)'}
              </p>
              <p className="text-xl font-bold text-red-600">
                {totalAmount.toFixed(2)} DT
              </p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            {totalCount} dépense(s)
          </p>
        </CardContent>
      </Card>

      {/* ── Search + filter ──────────────────────────────────── */}
      <div className="flex gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher une dépense..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
            className="pl-9"
          />
        </div>
        <Button
          variant="outline"
          onClick={() => setShowFilter(v => !v)}
          className="gap-2"
        >
          <Filter className="w-4 h-4" />
          Filtres
          {activeFilterCount > 0 && (
            <Badge className="h-5 w-5 p-0 flex items-center justify-center text-xs">
              {activeFilterCount}
            </Badge>
          )}
        </Button>
      </div>

      {/* ── Filter panel ─────────────────────────────────────── */}
      {showFilter && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Catégorie</Label>
                <Select
                  value={catFilter}
                  onValueChange={v => { setCatFilter(v); setPage(1) }}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toutes</SelectItem>
                    {CATEGORIES.map(c => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Du</Label>
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={e => { setDateFrom(e.target.value); setPage(1) }}
                  className="h-9 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Au</Label>
                <Input
                  type="date"
                  value={dateTo}
                  onChange={e => { setDateTo(e.target.value); setPage(1) }}
                  className="h-9 text-sm"
                />
              </div>
            </div>
            {activeFilterCount > 0 && (
              <button
                onClick={() => { setCatFilter('all'); setDateFrom(''); setDateTo(''); setPage(1) }}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mt-3 pt-3 border-t border-border"
              >
                <X className="w-3.5 h-3.5" /> Effacer les filtres
              </button>
            )}
          </CardContent>
        </Card>
      )}

      {error !== '' && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLoading && (
        <div className="flex items-center gap-2 py-8 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Chargement...</span>
        </div>
      )}

      {/* ── Expenses list ────────────────────────────────────── */}
      {!isLoading && expenses.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <TrendingDown className="w-8 h-8 text-muted-foreground mx-auto mb-3 opacity-40" />
            <p className="text-sm text-muted-foreground">
              Aucune dépense enregistrée.
            </p>
            <Button className="mt-4 gap-2" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Ajouter une dépense
            </Button>
          </CardContent>
        </Card>
      )}

      {!isLoading && expenses.length > 0 && (
        <Card>
          <CardContent className="p-0">
            {expenses.map((expense, index) => (
              <div key={expense.id}>
                <div className="flex items-start gap-4 px-5 py-3.5">

                  {/* Date */}
                  <div className="text-center shrink-0 w-10">
                    <p className="text-xs font-medium text-foreground leading-tight">
                      {expense.spent_at.split(' ')[0].split('/')[0]}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {expense.spent_at.split('/')[1]}/{expense.spent_at.split('/')[2]}
                    </p>
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-foreground">
                        {expense.description}
                      </p>
                      <Badge
                        variant="outline"
                        className={`text-xs ${CATEGORY_COLORS[expense.category] ?? ''}`}
                      >
                        {expense.categoryLabel}
                      </Badge>
                    </div>
                    {(expense.reference || expense.notes) && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {expense.reference && `Réf: ${expense.reference}`}
                        {expense.reference && expense.notes && ' · '}
                        {expense.notes}
                      </p>
                    )}
                  </div>

                  {/* Amount */}
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-red-600">
                      -{expense.amount.toFixed(2)} DT
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEdit(expense)}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(expense)}
                      disabled={actionId === expense.id}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                    >
                      {actionId === expense.id
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : <Trash2  className="w-3.5 h-3.5" />
                      }
                    </Button>
                  </div>
                </div>
                {index < expenses.length - 1 && <Separator />}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* ── Pagination ───────────────────────────────────────── */}
      {lastPage > 1 && !isLoading && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">Page {page} / {lastPage}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm"
              onClick={() => setPage(p => p - 1)} disabled={page === 1}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm"
              onClick={() => setPage(p => p + 1)} disabled={page === lastPage}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ── Expense form dialog ──────────────────────────────── */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editTarget ? 'Modifier la dépense' : 'Nouvelle dépense'}
            </DialogTitle>
            <DialogDescription>
              Enregistrez une dépense professionnelle.
            </DialogDescription>
          </DialogHeader>

          {formErr !== '' && (
            <Alert variant="destructive">
              <AlertDescription>{formErr}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Catégorie</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(c => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-desc">Description</Label>
              <Input
                id="exp-desc"
                required
                placeholder="ex: Facture Topnet Avril 2026"
                value={description}
                onChange={e => setDescription(e.target.value)}
                disabled={formLoad}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="exp-amount">Montant (DT)</Label>
                <Input
                  id="exp-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  disabled={formLoad}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="exp-date">Date</Label>
                <Input
                  id="exp-date"
                  type="date"
                  required
                  value={spentAt}
                  onChange={e => setSpentAt(e.target.value)}
                  disabled={formLoad}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-ref">
                Référence
                <span className="text-muted-foreground font-normal ml-1 text-xs">
                  (optionnel)
                </span>
              </Label>
              <Input
                id="exp-ref"
                placeholder="N° facture, reçu..."
                value={reference}
                onChange={e => setReference(e.target.value)}
                disabled={formLoad}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-notes">
                Notes
                <span className="text-muted-foreground font-normal ml-1 text-xs">
                  (optionnel)
                </span>
              </Label>
              <textarea
                id="exp-notes"
                rows={2}
                placeholder="Détails supplémentaires..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                disabled={formLoad}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <Button type="button" variant="outline" className="flex-1"
                onClick={() => setFormOpen(false)} disabled={formLoad}>
                Annuler
              </Button>
              <Button type="submit" className="flex-1" disabled={formLoad}>
                {formLoad
                  ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />...</>
                  : editTarget ? 'Enregistrer' : 'Créer'
                }
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

    </PageShell>
  )
}