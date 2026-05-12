// src/pages/StatisticsPage.tsx
import { useState, useMemo } from 'react'
import {
  TrendingUp, TrendingDown, DollarSign,
  ShoppingCart, Package, AlertTriangle, Loader2,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge }     from '@/components/ui/badge'
import { Input }     from '@/components/ui/input'
import { Label }     from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import PageShell     from '@/components/PageShell'
import { useApi }    from '@/hooks/useApi'

// ── Types ──────────────────────────────────────────────────────

interface MonthStats {
  month:       string
  revenue:     number
  expenses:    number
  profit:      number
  cost:        number
  transaction_count: number
}

interface TopItem {
  reference_name: string
  type:           string
  total_quantity: number
  total_revenue:  number
  total_profit:   number
  count:          number
}

interface LowStockItem {
  id:             number
  name:           string
  stock_quantity: number
  min_stock:      number
  unit:           string
}

interface ApiResponse {
  period: { from: string; to: string }
  summary: {
    total_revenue:     number
    total_cost:        number
    total_profit:      number
    total_expenses:    number
    net_profit:        number
    transaction_count: number
    expense_count:     number
  }
  monthly:     MonthStats[]
  top_services:TopItem[]
  top_products:TopItem[]
  low_stock:   LowStockItem[]
}

// ── Component ──────────────────────────────────────────────────

export default function StatisticsPage() {
  // Default to current month
  const now     = new Date()
  const firstDay= `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0)
                    .toISOString().split('T')[0]

  const [dateFrom, setDateFrom] = useState(firstDay)
  const [dateTo,   setDateTo]   = useState(lastDay)

  const params = useMemo(
    () => ({ date_from: dateFrom, date_to: dateTo }),
    [dateFrom, dateTo]
  )

  const { data, isLoading, error } = useApi<ApiResponse>(
    '/api/statistics', params
  )

  return (
    <PageShell
      title="Statistiques"
      description="Vue d'ensemble de votre activité."
    >
      {/* ── Date range picker ───────────────────────────────── */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="space-y-1.5">
              <Label className="text-xs">Du</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                className="h-9 text-sm w-40"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Au</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                className="h-9 text-sm w-40"
              />
            </div>
            {/* Quick period buttons */}
            <div className="flex gap-2 mt-5">
              {[
                {
                  label: 'Ce mois',
                  from:  firstDay,
                  to:    lastDay,
                },
                {
                  label: 'Cette année',
                  from:  `${now.getFullYear()}-01-01`,
                  to:    `${now.getFullYear()}-12-31`,
                },
                {
                  label: '30 derniers jours',
                  from:  new Date(now.getTime() - 30*24*60*60*1000)
                              .toISOString().split('T')[0],
                  to:    now.toISOString().split('T')[0],
                },
              ].map(period => (
                <button
                  key={period.label}
                  onClick={() => { setDateFrom(period.from); setDateTo(period.to) }}
                  className="text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                >
                  {period.label}
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {error !== '' && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {isLoading && (
        <div className="flex items-center gap-2 py-8 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Calcul en cours...</span>
        </div>
      )}

      {!isLoading && data && (
        <>
          {/* ── Summary cards ──────────────────────────────── */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              {
                label:  'Chiffre d\'affaires',
                value:  `${data.summary.total_revenue.toFixed(2)} DT`,
                icon:   <DollarSign  className="w-4 h-4 text-blue-600" />,
                bg:     'bg-blue-50',
                color:  'text-blue-600',
              },
              {
                label:  'Bénéfice brut',
                value:  `${data.summary.total_profit.toFixed(2)} DT`,
                icon:   <TrendingUp  className="w-4 h-4 text-emerald-600" />,
                bg:     'bg-emerald-50',
                color:  'text-emerald-600',
              },
              {
                label:  'Dépenses',
                value:  `${data.summary.total_expenses.toFixed(2)} DT`,
                icon:   <TrendingDown className="w-4 h-4 text-red-600" />,
                bg:     'bg-red-50',
                color:  'text-red-600',
              },
              {
                label:  'Bénéfice net',
                value:  `${data.summary.net_profit.toFixed(2)} DT`,
                icon:   <DollarSign  className="w-4 h-4 text-violet-600" />,
                bg:     'bg-violet-50',
                color:  data.summary.net_profit >= 0 ? 'text-violet-600' : 'text-red-600',
              },
              {
                label:  'Ventes',
                value:  String(data.summary.transaction_count),
                icon:   <ShoppingCart className="w-4 h-4 text-amber-600" />,
                bg:     'bg-amber-50',
                color:  'text-amber-600',
              },
            ].map(card => (
              <Card key={card.label}>
                <CardContent className="pt-4 pb-3">
                  <div className={`w-8 h-8 rounded-lg ${card.bg} flex items-center justify-center mb-2`}>
                    {card.icon}
                  </div>
                  <p className="text-xs text-muted-foreground">{card.label}</p>
                  <p className={`text-lg font-bold mt-0.5 ${card.color}`}>
                    {card.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* ── Monthly breakdown ────────────────────────────── */}
          {data.monthly.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Par mois</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {data.monthly.map((month, index) => {
                  const maxRevenue = Math.max(...data.monthly.map(m => m.revenue), 1)
                  const barWidth   = Math.max((month.revenue / maxRevenue) * 100, 2)

                  return (
                    <div key={month.month}>
                      <div className="flex items-center gap-4 px-5 py-3">
                        <div className="w-16 text-xs font-medium text-foreground shrink-0">
                          {month.month}
                        </div>
                        <div className="flex-1">
                          {/* Visual bar */}
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full transition-all"
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>
                        </div>
                        <div className="text-right shrink-0 space-y-0.5">
                          <p className="text-sm font-semibold text-blue-600">
                            {month.revenue.toFixed(2)} DT
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Dép: {month.expenses.toFixed(2)} DT
                          </p>
                          <p className={`text-xs font-medium ${
                            month.profit - month.expenses >= 0
                              ? 'text-emerald-600'
                              : 'text-red-500'
                          }`}>
                            Net: {(month.profit - month.expenses).toFixed(2)} DT
                          </p>
                        </div>
                      </div>
                      {index < data.monthly.length - 1 && <Separator />}
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* ── Top services ─────────────────────────────── */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-blue-600" />
                  Services les plus vendus
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {data.top_services.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-8">
                    Aucun service vendu
                  </p>
                ) : (
                  data.top_services.map((item, index) => (
                    <div key={item.reference_name}>
                      <div className="flex items-center gap-3 px-5 py-3">
                        <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-xs font-bold text-blue-700 shrink-0">
                          {index + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {item.reference_name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {item.total_quantity} fois vendu
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold text-foreground">
                            {item.total_revenue.toFixed(2)} DT
                          </p>
                          <p className="text-xs text-emerald-600">
                            +{item.total_profit.toFixed(2)} DT
                          </p>
                        </div>
                      </div>
                      {index < data.top_services.length - 1 && <Separator />}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* ── Top products ──────────────────────────────── */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Package className="w-4 h-4 text-violet-600" />
                  Produits les plus vendus
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {data.top_products.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-8">
                    Aucun produit vendu
                  </p>
                ) : (
                  data.top_products.map((item, index) => (
                    <div key={item.reference_name}>
                      <div className="flex items-center gap-3 px-5 py-3">
                        <div className="w-6 h-6 rounded-full bg-violet-100 flex items-center justify-center text-xs font-bold text-violet-700 shrink-0">
                          {index + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {item.reference_name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {item.total_quantity} unité(s) vendue(s)
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold text-foreground">
                            {item.total_revenue.toFixed(2)} DT
                          </p>
                          <p className="text-xs text-emerald-600">
                            +{item.total_profit.toFixed(2)} DT
                          </p>
                        </div>
                      </div>
                      {index < data.top_products.length - 1 && <Separator />}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* ── Low stock warnings ───────────────────────────── */}
          {data.low_stock.length > 0 && (
            <Card className="border-amber-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Produits en stock faible
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {data.low_stock.map((item, index) => (
                  <div key={item.id}>
                    <div className="flex items-center gap-3 px-5 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          {item.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Minimum: {item.min_stock} {item.unit}(s)
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={`shrink-0 ${
                          item.stock_quantity === 0
                            ? 'border-red-200 text-red-700 bg-red-50'
                            : 'border-amber-200 text-amber-700 bg-amber-50'
                        }`}
                      >
                        {item.stock_quantity === 0
                          ? 'Rupture'
                          : `${item.stock_quantity} restant(s)`
                        }
                      </Badge>
                    </div>
                    {index < data.low_stock.length - 1 && <Separator />}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

        </>
      )}
    </PageShell>
  )
}