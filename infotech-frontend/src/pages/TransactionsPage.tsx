// src/pages/TransactionsPage.tsx
import { useState, useMemo } from 'react'
import {
  Search, Filter, X, Loader2, Receipt,
  Trash2, FileText, ChevronLeft, ChevronRight,
} from 'lucide-react'
import { Button }    from '@/components/ui/button'
import { Input }     from '@/components/ui/input'
import { Label }     from '@/components/ui/label'
import { Badge }     from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select'
import PageShell  from '@/components/PageShell'
import { useApi } from '@/hooks/useApi'
import { getCsrfCookie, apiCall } from '@/lib/apiClient'

// ── Types ──────────────────────────────────────────────────────

interface Transaction {
  id:             number
  type:           'service' | 'product'
  reference_name: string
  quantity:       number
  unit_price:     number
  total_price:    number
  buy_price:      number
  profit:         number
  client_name:    string | null
  client_phone:   string | null
  has_invoice:    boolean
  invoice_number: string | null
  notes:          string | null
  sold_at:        string
  sold_at_date:   string
  recorded_by:    string
}

interface Totals {
  revenue: number
  cost:    number
  profit:  number
  count:   number
}

interface ApiResponse {
  transactions: {
    data:         Transaction[]
    current_page: number
    last_page:    number
    total:        number
  }
  totals: Totals
}

// ── Component ──────────────────────────────────────────────────

export default function TransactionsPage() {
  const [search,     setSearch]     = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [dateFrom,   setDateFrom]   = useState('')
  const [dateTo,     setDateTo]     = useState('')
  const [showFilter, setShowFilter] = useState(false)
  const [page,       setPage]       = useState(1)
  const [actionId,   setActionId]   = useState<number | null>(null)
  const [invoiceLoad,setInvoiceLoad]= useState<number | null>(null)

  // Invoice dialog state
  const [invoiceOpen,    setInvoiceOpen]    = useState(false)
  const [invoiceTarget,  setInvoiceTarget]  = useState<Transaction | null>(null)
  const [clientName,     setClientName]     = useState('')
  const [clientPhone,    setClientPhone]    = useState('')
  const [clientAddress,  setClientAddress]  = useState('')
  const [invoiceSaving,  setInvoiceSaving]  = useState(false)
  const [invoiceError,   setInvoiceError]   = useState('')

  const params = useMemo(() => ({
    search,
    type:      typeFilter === 'all' ? '' : typeFilter,
    date_from: dateFrom,
    date_to:   dateTo,
    page:      String(page),
  }), [search, typeFilter, dateFrom, dateTo, page])

  const { data, isLoading, error, refetch } = useApi<ApiResponse>(
    '/api/transactions', params
  )

  const transactions = data?.transactions.data    ?? []
  const totals       = data?.totals
  const lastPage     = data?.transactions.last_page ?? 1
  const totalCount   = data?.transactions.total     ?? 0

  const activeFilterCount = [
    typeFilter !== 'all' ? typeFilter : '',
    dateFrom,
    dateTo,
  ].filter(Boolean).length

  // ── Delete transaction ─────────────────────────────────────────
  const handleDelete = async (t: Transaction) => {
    if (!confirm(`Supprimer cette transaction "${t.reference_name}" ?`)) return
    setActionId(t.id)
    try {
      await getCsrfCookie()
      await apiCall(`/api/transactions/${t.id}`, { method: 'DELETE' })
      refetch()
    } catch (err: unknown) {
      const msg = err instanceof Object && 'message' in err
        ? String((err as Record<string, unknown>).message)
        : 'Erreur de suppression.'
      alert(msg)
    } finally {
      setActionId(null)
    }
  }

  // ── Open invoice dialog ────────────────────────────────────────
  const openInvoiceDialog = (t: Transaction) => {
    setInvoiceTarget(t)
    setClientName(t.client_name   ?? '')
    setClientPhone(t.client_phone ?? '')
    setClientAddress('')
    setInvoiceError('')
    setInvoiceOpen(true)
  }

  // ── Generate invoice ───────────────────────────────────────────
  const handleGenerateInvoice = async () => {
    if (!invoiceTarget) return
    setInvoiceSaving(true)
    setInvoiceError('')

    try {
      await getCsrfCookie()

      // Backend returns the PDF as a blob
      // We open it in a new tab for the user to print/save
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/transactions/${invoiceTarget.id}/invoice`,
        {
          method:      'POST',
          credentials: 'include',
          headers: {
            'Content-Type':  'application/json',
            'Accept':        'application/pdf',
            'X-XSRF-TOKEN':  decodeURIComponent(
              document.cookie.split('; ')
                .find(r => r.startsWith('XSRF-TOKEN='))?.split('=')[1] ?? ''
            ),
          },
          body: JSON.stringify({
            client_name:    clientName    || null,
            client_phone:   clientPhone   || null,
            client_address: clientAddress || null,
          }),
        }
      )

      if (!response.ok) {
        const err = await response.json()
        throw err
      }

      // Convert response to blob and open in new tab
      const blob = await response.blob()
      const url  = URL.createObjectURL(blob)
      window.open(url, '_blank')

      setInvoiceOpen(false)
      refetch()

    } catch (err: unknown) {
      const msg = err instanceof Object && 'message' in err
        ? String((err as Record<string, unknown>).message)
        : 'Erreur de génération.'
      setInvoiceError(msg)
    } finally {
      setInvoiceSaving(false)
    }
  }

  // ── Clear filters ──────────────────────────────────────────────
  const clearFilters = () => {
    setTypeFilter('all')
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }

  return (
    <PageShell
      title="Transactions"
      description="Historique de toutes vos ventes."
    >
      {/* ── Summary cards ──────────────────────────────────── */}
      {totals && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Ventes',    value: totals.count,               suffix: '',   color: 'text-foreground' },
            { label: 'Chiffre',   value: totals.revenue.toFixed(2),  suffix: ' DT', color: 'text-blue-600' },
            { label: 'Coût',      value: totals.cost.toFixed(2),     suffix: ' DT', color: 'text-red-500' },
            { label: 'Bénéfice',  value: totals.profit.toFixed(2),   suffix: ' DT', color: 'text-emerald-600' },
          ].map(card => (
            <Card key={card.label}>
              <CardContent className="pt-4 pb-3">
                <p className="text-xs text-muted-foreground">{card.label}</p>
                <p className={`text-xl font-bold mt-0.5 ${card.color}`}>
                  {card.value}{card.suffix}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ── Search + filter bar ─────────────────────────────── */}
      <div className="flex gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher..."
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

      {/* ── Filter panel ────────────────────────────────────── */}
      {showFilter && (
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Type</Label>
                <Select
                  value={typeFilter}
                  onValueChange={v => { setTypeFilter(v); setPage(1) }}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tous</SelectItem>
                    <SelectItem value="service">Services</SelectItem>
                    <SelectItem value="product">Produits</SelectItem>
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
                onClick={clearFilters}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mt-3 pt-3 border-t border-border"
              >
                <X className="w-3.5 h-3.5" />
                Effacer les filtres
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

      {/* Results count */}
      {!isLoading && (
        <p className="text-xs text-muted-foreground">
          {totalCount} transaction(s) trouvée(s)
        </p>
      )}

      {/* ── Transactions list ────────────────────────────────── */}
      {!isLoading && transactions.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <Receipt className="w-8 h-8 text-muted-foreground mx-auto mb-3 opacity-40" />
            <p className="text-sm text-muted-foreground">
              Aucune transaction trouvée.
            </p>
          </CardContent>
        </Card>
      )}

      {!isLoading && transactions.length > 0 && (
        <Card>
          <CardContent className="p-0">
            {transactions.map((t, index) => (
              <div key={t.id}>
                <div className="flex items-start gap-4 px-5 py-3.5">

                  {/* Type badge */}
                  <div className={`
                    w-8 h-8 rounded-lg flex items-center justify-center
                    shrink-0 mt-0.5
                    ${t.type === 'service' ? 'bg-blue-50' : 'bg-violet-50'}
                  `}>
                    <Receipt className={`w-4 h-4 ${
                      t.type === 'service' ? 'text-blue-600' : 'text-violet-600'
                    }`} />
                  </div>

                  {/* Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-foreground">
                        {t.reference_name}
                      </p>
                      <Badge variant="secondary" className="text-xs">
                        {t.type === 'service' ? 'Service' : 'Produit'}
                      </Badge>
                      {t.has_invoice && (
                        <Badge
                          variant="outline"
                          className="text-xs border-blue-200 text-blue-700 bg-blue-50"
                        >
                          {t.invoice_number}
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <p className="text-xs text-muted-foreground">
                        {t.quantity} × {t.unit_price.toFixed(2)} DT
                        {t.client_name && ` · ${t.client_name}`}
                      </p>
                    </div>

                    {t.notes && (
                      <p className="text-xs text-muted-foreground mt-0.5 italic">
                        {t.notes}
                      </p>
                    )}
                  </div>

                  {/* Amounts */}
                  <div className="text-right shrink-0 space-y-0.5">
                    <p className="text-sm font-semibold text-foreground">
                      {t.total_price.toFixed(2)} DT
                    </p>
                    <p className="text-xs text-emerald-600">
                      +{t.profit.toFixed(2)} DT
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t.sold_at}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0 mt-0.5">
                    {/* Generate invoice */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openInvoiceDialog(t)}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-blue-600"
                      title={t.has_invoice ? 'Réimprimer la facture' : 'Générer une facture'}
                    >
                      <FileText className="w-3.5 h-3.5" />
                    </Button>

                    {/* Delete — only today's transactions */}
                    {t.sold_at_date === new Date().toISOString().split('T')[0] && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(t)}
                        disabled={actionId === t.id}
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                        title="Supprimer"
                      >
                        {actionId === t.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <Trash2  className="w-3.5 h-3.5" />
                        }
                      </Button>
                    )}
                  </div>
                </div>
                {index < transactions.length - 1 && <Separator />}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* ── Pagination ───────────────────────────────────────── */}
      {lastPage > 1 && !isLoading && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} / {lastPage}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => p - 1)}
              disabled={page === 1}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => p + 1)}
              disabled={page === lastPage}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ── Invoice dialog ───────────────────────────────────── */}
      {invoiceOpen && invoiceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-background border border-border rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <div>
              <h3 className="font-semibold text-foreground">
                {invoiceTarget.has_invoice
                  ? 'Réimprimer la facture'
                  : 'Générer une facture'
                }
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                {invoiceTarget.reference_name} — {invoiceTarget.total_price.toFixed(2)} DT
              </p>
            </div>

            {invoiceError !== '' && (
              <Alert variant="destructive">
                <AlertDescription>{invoiceError}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="inv-name" className="text-xs">
                  Nom du client
                </Label>
                <Input
                  id="inv-name"
                  placeholder="Nom complet"
                  value={clientName}
                  onChange={e => setClientName(e.target.value)}
                  className="h-9"
                  disabled={invoiceSaving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-phone" className="text-xs">
                  Téléphone
                </Label>
                <Input
                  id="inv-phone"
                  placeholder="+216 XX XXX XXX"
                  value={clientPhone}
                  onChange={e => setClientPhone(e.target.value)}
                  className="h-9"
                  disabled={invoiceSaving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-addr" className="text-xs">
                  Adresse
                  <span className="text-muted-foreground ml-1">(optionnel)</span>
                </Label>
                <textarea
                  id="inv-addr"
                  rows={2}
                  placeholder="Adresse du client..."
                  value={clientAddress}
                  onChange={e => setClientAddress(e.target.value)}
                  disabled={invoiceSaving}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setInvoiceOpen(false)}
                disabled={invoiceSaving}
              >
                Annuler
              </Button>
              <Button
                className="flex-1 gap-2"
                onClick={handleGenerateInvoice}
                disabled={invoiceSaving}
              >
                {invoiceSaving
                  ? <><Loader2 className="w-4 h-4 animate-spin" />Génération...</>
                  : <><FileText className="w-4 h-4" />Générer PDF</>
                }
              </Button>
            </div>
          </div>
        </div>
      )}

    </PageShell>
  )
}