// src/pages/DashboardPage.tsx
import { useGetIdentity } from '@refinedev/core'
import {
  TrendingUp, TrendingDown, ShoppingCart,
  DollarSign, Package, Wrench, AlertTriangle,
  Receipt, ArrowUpRight, ArrowDownRight,
  BarChart3, ShieldCheck, Loader2,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge }     from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useApi }    from '@/hooks/useApi'
import { useMemo }   from 'react'

// ── Types ──────────────────────────────────────────────────────

interface AuthUser { name: string; email: string; role: string }

interface DashboardData {
  today: {
    revenue:        number
    profit:         number
    count:          number
    revenue_change: number | null
  }
  month: {
    revenue:     number
    profit:      number
    expenses:    number
    net_profit:  number
    count:       number
  }
  catalog: {
    services: number
    products: number
  }
  recent_transactions: {
    id:             number
    type:           'service' | 'product'
    reference_name: string
    quantity:       number
    total_price:    number
    client_name:    string | null
    sold_at:        string
    recorded_by:    string
  }[]
  low_stock: {
    id:             number
    name:           string
    stock_quantity: number
    min_stock:      number
    unit:           string
  }[]
}

// ── Small helper component — one stat card ─────────────────────
// Extracted so we don't repeat the same card structure 6 times
function StatCard({
  label, value, sub, icon, iconBg, iconColor, trend, trendLabel,
}: {
  label:      string
  value:      string
  sub?:       string
  icon:       React.ReactNode
  iconBg:     string
  iconColor:  string
  trend?:     number | null    // positive = good, negative = bad
  trendLabel?:string
}) {
  return (
    <Card>
      <CardContent className="pt-4 pb-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
            {sub && (
              <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>
            )}
            {/* Trend indicator — shows % change vs yesterday */}
            {trend !== null && trend !== undefined && (
              <div className={`
                flex items-center gap-1 mt-1.5 text-xs font-medium
                ${trend >= 0 ? 'text-emerald-600' : 'text-red-500'}
              `}>
                {trend >= 0
                  ? <ArrowUpRight   className="w-3.5 h-3.5" />
                  : <ArrowDownRight className="w-3.5 h-3.5" />
                }
                {Math.abs(trend)}% {trendLabel}
              </div>
            )}
          </div>
          {/* Icon badge */}
          <div className={`
            w-10 h-10 rounded-xl flex items-center justify-center
            shrink-0 ${iconBg}
          `}>
            <span className={iconColor}>{icon}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ── Main component ─────────────────────────────────────────────

export default function DashboardPage() {
  const { data: user }  = useGetIdentity<AuthUser>()

  // Empty params object — stable reference so useApi does not loop
  const params = useMemo(() => ({}), [])

  const { data, isLoading, error } = useApi<DashboardData>(
    '/api/dashboard', params
  )

  // Get the current hour to show appropriate greeting
  // "Bonjour" in the morning, "Bonsoir" in the evening
  const hour     = new Date().getHours()
  const greeting = hour < 12
    ? 'Bonjour'
    : hour < 18
      ? 'Bon après-midi'
      : 'Bonsoir'

  return (
    <div className="space-y-6 max-w-5xl">

      {/* ── Page header ─────────────────────────────────────── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {greeting}, {user?.name?.split(' ')[0] ?? 'Admin'} 👋
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {new Date().toLocaleDateString('fr-FR', {
              weekday: 'long',
              day:     'numeric',
              month:   'long',
              year:    'numeric',
            })}
          </p>
        </div>
        {/* Live indicator — shows the data is real-time */}
        <Badge variant="secondary" className="gap-1.5 mt-1">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          En ligne
        </Badge>
      </div>

      {/* ── Error state ──────────────────────────────────────── */}
      {error !== '' && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* ── Loading state ────────────────────────────────────── */}
      {isLoading && (
        <div className="flex items-center gap-2 text-muted-foreground py-4">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Chargement du tableau de bord...</span>
        </div>
      )}

      {data && (
        <>
          {/* ── TODAY'S STATS (top row) ─────────────────────── */}
          {/*
            This is the first thing you see every morning.
            Today's revenue and profit tell you how the day is going.
            The % change vs yesterday gives immediate context.
          */}
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
              Aujourd'hui
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <StatCard
                label="Chiffre d'affaires"
                value={`${data.today.revenue.toFixed(2)} DT`}
                icon={<DollarSign className="w-5 h-5" />}
                iconBg="bg-blue-50"
                iconColor="text-blue-600"
                trend={data.today.revenue_change}
                trendLabel="vs hier"
              />
              <StatCard
                label="Bénéfice brut"
                value={`${data.today.profit.toFixed(2)} DT`}
                icon={<TrendingUp className="w-5 h-5" />}
                iconBg="bg-emerald-50"
                iconColor="text-emerald-600"
              />
              <StatCard
                label="Ventes effectuées"
                value={String(data.today.count)}
                sub="transactions aujourd'hui"
                icon={<ShoppingCart className="w-5 h-5" />}
                iconBg="bg-amber-50"
                iconColor="text-amber-600"
              />
            </div>
          </div>

          {/* ── THIS MONTH'S STATS (second row) ─────────────── */}
          {/*
            The month view shows the bigger picture.
            Net profit = gross profit minus all expenses this month.
            This is your real earnings — what you actually keep.
          */}
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
              Ce mois-ci
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard
                label="Chiffre d'affaires"
                value={`${data.month.revenue.toFixed(2)} DT`}
                sub={`${data.month.count} ventes`}
                icon={<BarChart3 className="w-5 h-5" />}
                iconBg="bg-blue-50"
                iconColor="text-blue-600"
              />
              <StatCard
                label="Bénéfice brut"
                value={`${data.month.profit.toFixed(2)} DT`}
                sub="avant dépenses"
                icon={<TrendingUp className="w-5 h-5" />}
                iconBg="bg-emerald-50"
                iconColor="text-emerald-600"
              />
              <StatCard
                label="Dépenses"
                value={`${data.month.expenses.toFixed(2)} DT`}
                sub="charges du mois"
                icon={<TrendingDown className="w-5 h-5" />}
                iconBg="bg-red-50"
                iconColor="text-red-500"
              />
              <StatCard
                label="Bénéfice net"
                value={`${data.month.net_profit.toFixed(2)} DT`}
                sub="après dépenses"
                icon={<DollarSign className="w-5 h-5" />}
                iconBg={data.month.net_profit >= 0 ? 'bg-violet-50' : 'bg-red-50'}
                iconColor={data.month.net_profit >= 0 ? 'text-violet-600' : 'text-red-600'}
              />
            </div>
          </div>

          {/* ── LOW STOCK WARNING ────────────────────────────── */}
          {/*
            Only shown when there are products to restock.
            You don't want to miss running out of popular items.
            Clicking the badge takes you to the inventory page.
          */}
          {data.low_stock.length > 0 && (
            <Alert className="border-amber-200 bg-amber-50">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <AlertDescription className="ml-2 text-amber-800">
                <strong>
                  {data.low_stock.length} produit(s) à réapprovisionner:
                </strong>
                {' '}
                {data.low_stock.map((p, i) => (
                  <span key={p.id}>
                    {p.name}
                    {' '}
                    <span className="font-medium">
                      ({p.stock_quantity}/{p.min_stock} {p.unit}s)
                    </span>
                    {i < data.low_stock.length - 1 ? ', ' : ''}
                  </span>
                ))}
                <a
                  href="/inventory"
                  className="ml-2 underline underline-offset-2 font-medium"
                >
                  Gérer le stock →
                </a>
              </AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

            {/* ── RECENT TRANSACTIONS ──────────────────────── */}
            {/*
              The last 5 sales — your recent activity.
              Lets you quickly verify the last thing that was recorded.
              Useful if a client comes back with a question.
            */}
            <div className="lg:col-span-2">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-primary" />
                      Dernières ventes
                    </CardTitle>
                    <a
                      href="/transactions"
                      className="text-xs text-primary hover:underline underline-offset-4"
                    >
                      Voir tout →
                    </a>
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  {data.recent_transactions.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      Aucune vente enregistrée aujourd'hui.
                    </p>
                  ) : (
                    data.recent_transactions.map((t, index) => (
                      <div key={t.id}>
                        <div className="flex items-center gap-3 px-5 py-3">

                          {/* Type icon — service = blue, product = violet */}
                          <div className={`
                            w-7 h-7 rounded-lg flex items-center
                            justify-center shrink-0
                            ${t.type === 'service' ? 'bg-blue-50' : 'bg-violet-50'}
                          `}>
                            {t.type === 'service'
                              ? <Wrench  className="w-3.5 h-3.5 text-blue-600" />
                              : <Package className="w-3.5 h-3.5 text-violet-600" />
                            }
                          </div>

                          {/* Transaction name + client */}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {t.reference_name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {t.quantity > 1 && `×${t.quantity} · `}
                              {t.client_name ?? 'Client anonyme'}
                              {' · '}
                              {t.sold_at}
                            </p>
                          </div>

                          {/* Price */}
                          <p className="text-sm font-semibold text-foreground shrink-0">
                            {t.total_price.toFixed(2)} DT
                          </p>
                        </div>

                        {index < data.recent_transactions.length - 1 && (
                          <Separator />
                        )}
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>

            {/* ── CATALOG SUMMARY + SECURITY STATUS ────────── */}
            <div className="space-y-4">

              {/* Catalog overview */}
              {/*
                Quick count of how many services and products
                you have active in the system.
                Clicking takes you to the relevant page.
              */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Catalogue</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <a href="/services" className="block">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-accent transition-colors">
                      <div className="flex items-center gap-2">
                        <Wrench className="w-4 h-4 text-blue-600" />
                        <span className="text-sm text-foreground">Services actifs</span>
                      </div>
                      <Badge variant="secondary">
                        {data.catalog.services}
                      </Badge>
                    </div>
                  </a>

                  <a href="/inventory" className="block">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-accent transition-colors">
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-violet-600" />
                        <span className="text-sm text-foreground">Produits en stock</span>
                      </div>
                      <Badge variant="secondary">
                        {data.catalog.products}
                      </Badge>
                    </div>
                  </a>
                </CardContent>
              </Card>

              {/* Security status */}
              {/*
                Reassuring reminder that all security layers are active.
                Visible every day — keeps security top of mind.
              */}
              <Card className="border-primary/20 bg-primary/5">
                <CardContent className="flex items-start gap-3 pt-4 pb-4">
                  <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Système sécurisé
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                      2FA · Sessions chiffrées · Journal d'activité actif
                    </p>
                  </div>
                </CardContent>
              </Card>

            </div>
          </div>

          {/* ── QUICK ACTIONS ──────────────────────────────── */}
          {/*
            The most common actions — one click away from the dashboard.
            No need to navigate through the sidebar for everyday tasks.
          */}
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
              Actions rapides
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                {
                  href:  '/new-sale',
                  icon:  <ShoppingCart className="w-5 h-5 text-primary" />,
                  bg:    'bg-primary/10',
                  label: 'Nouvelle vente',
                  desc:  'Enregistrer une vente',
                },
                {
                  href:  '/expenses',
                  icon:  <TrendingDown className="w-5 h-5 text-red-600" />,
                  bg:    'bg-red-50',
                  label: 'Dépense',
                  desc:  'Ajouter une dépense',
                },
                {
                  href:  '/transactions',
                  icon:  <Receipt className="w-5 h-5 text-blue-600" />,
                  bg:    'bg-blue-50',
                  label: 'Transactions',
                  desc:  'Voir l\'historique',
                },
                {
                  href:  '/statistics',
                  icon:  <BarChart3 className="w-5 h-5 text-emerald-600" />,
                  bg:    'bg-emerald-50',
                  label: 'Statistiques',
                  desc:  'Voir les rapports',
                },
              ].map(action => (
                <a key={action.href} href={action.href} className="block">
                  <Card className="hover:border-primary/30 hover:bg-accent/50 transition-colors cursor-pointer">
                    <CardContent className="pt-4 pb-4">
                      <div className={`
                        w-9 h-9 rounded-lg flex items-center
                        justify-center mb-3 ${action.bg}
                      `}>
                        {action.icon}
                      </div>
                      <p className="text-sm font-medium text-foreground">
                        {action.label}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {action.desc}
                      </p>
                    </CardContent>
                  </Card>
                </a>
              ))}
            </div>
          </div>

        </>
      )}
    </div>
  )
}