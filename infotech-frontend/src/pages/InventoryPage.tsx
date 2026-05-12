import { useMemo, useState } from 'react'
import {
  Plus, Pencil, Trash2, Search, Loader2,
  AlertTriangle, XCircle, PackagePlus,
} from 'lucide-react'
import { Button }  from '@/components/ui/button'
import { Input }   from '@/components/ui/input'
import { Badge }   from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Card, CardContent, CardHeader, CardTitle,
} from '@/components/ui/card'
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { Label }     from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import PageShell     from '@/components/PageShell'
import { useApi }    from '@/hooks/useApi'
import { getCsrfCookie, apiCall } from '@/lib/apiClient'
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select'

// ── Types ──────────────────────────────────────────────────────

interface Product {
  id:              number
  name:            string
  category:        string
  categoryLabel:   string
  description:     string | null
  buy_price:       number
  sell_price:      number
  profit_per_unit: number
  stock_quantity:  number
  min_stock:       number
  unit:            string
  is_active:       boolean
  is_low_stock:    boolean
  is_out_of_stock: boolean
  created_at:      string
}

interface ApiResponse { products: Product[] }

// ── Category tabs ──────────────────────────────────────────────

const TABS = [
  { key: '',             label: 'Tous' },
  { key: 'cables',       label: 'Câbles' },
  { key: 'ink',          label: 'Encre' },
  { key: 'paper',        label: 'Papier' },
  { key: 'storage',      label: 'Stockage' },
  { key: 'accessories',  label: 'Accessoires' },
  { key: 'components',   label: 'Composants' },
  { key: 'other',        label: 'Autre' },
]

const PRODUCT_CATEGORIES = [
  { value: 'cables',      label: 'Câbles' },
  { value: 'ink',         label: 'Encre / Toner' },
  { value: 'paper',       label: 'Papier' },
  { value: 'storage',     label: 'Stockage' },
  { value: 'accessories', label: 'Accessoires' },
  { value: 'components',  label: 'Composants' },
  { value: 'other',       label: 'Autre' },
]

// ── Component ──────────────────────────────────────────────────

export default function InventoryPage() {
  const [activeTab,  setActiveTab]  = useState('')
  const [search,     setSearch]     = useState('')
  const [formOpen,   setFormOpen]   = useState(false)
  const [editTarget, setEditTarget] = useState<Product | undefined>()
  const [stockOpen,  setStockOpen]  = useState(false)
  const [stockTarget,setStockTarget]= useState<Product | undefined>()
  const [actionId,   setActionId]   = useState<number | null>(null)

  // Form state
  const [name,     setName]     = useState('')
  const [category, setCategory] = useState('cables')
  const [desc,     setDesc]     = useState('')
  const [buyPrice, setBuyPrice] = useState('')
  const [sellPrice,setSellPrice]= useState('')
  const [stock,    setStock]    = useState('')
  const [minStock, setMinStock] = useState('5')
  const [unit,     setUnit]     = useState('pièce')
  const [formLoad, setFormLoad] = useState(false)
  const [formErr,  setFormErr]  = useState('')

  // Stock adjustment state
  const [adjustment, setAdjustment] = useState('')
  const [stockNote,  setStockNote]  = useState('')
  const [stockLoad,  setStockLoad]  = useState(false)
  const [stockErr,   setStockErr]   = useState('')

  

const params = useMemo(
  () => ({ category: activeTab, search }),
  [activeTab, search]
)

const { data, isLoading, error, refetch } = useApi<ApiResponse>(
  '/api/products',
  params
)

  const products = data?.products ?? []

  // Low stock warnings — products below minimum
  const lowStockProducts = products.filter(p => p.is_low_stock)

  // ── Open form ──────────────────────────────────────────────────
  const openCreate = () => {
    setEditTarget(undefined)
    setName(''); setCategory('cables'); setDesc('')
    setBuyPrice(''); setSellPrice(''); setStock('')
    setMinStock('5'); setUnit('pièce'); setFormErr('')
    setFormOpen(true)
  }

  const openEdit = (product: Product) => {
    setEditTarget(product)
    setName(product.name)
    setCategory(product.category)
    setDesc(product.description ?? '')
    setBuyPrice(String(product.buy_price))
    setSellPrice(String(product.sell_price))
    setStock(String(product.stock_quantity))
    setMinStock(String(product.min_stock))
    setUnit(product.unit)
    setFormErr('')
    setFormOpen(true)
  }

  // ── Submit product form ────────────────────────────────────────
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormLoad(true)
    setFormErr('')

    try {
      await getCsrfCookie()
      const payload = {
        name, category,
        description:    desc || null,
        buy_price:      parseFloat(buyPrice),
        sell_price:     parseFloat(sellPrice),
        stock_quantity: parseInt(stock),
        min_stock:      parseInt(minStock),
        unit,
      }

      if (editTarget?.id) {
        await apiCall(`/api/products/${editTarget.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await apiCall('/api/products', {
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

  // ── Stock adjustment ───────────────────────────────────────────
  const openStockAdjust = (product: Product) => {
    setStockTarget(product)
    setAdjustment('')
    setStockNote('')
    setStockErr('')
    setStockOpen(true)
  }

  const handleStockAdjust = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!stockTarget) return
    setStockLoad(true)
    setStockErr('')

    try {
      await getCsrfCookie()
      await apiCall(`/api/products/${stockTarget.id}/stock`, {
        method: 'POST',
        body: JSON.stringify({
          adjustment: parseInt(adjustment),
          notes: stockNote || null,
        }),
      })
      refetch()
      setStockOpen(false)
    } catch (err: unknown) {
      const msg = err instanceof Object && 'message' in err
        ? String((err as Record<string, unknown>).message)
        : 'Erreur.'
      setStockErr(msg)
    } finally {
      setStockLoad(false)
    }
  }

  // ── Delete product ─────────────────────────────────────────────
  const handleDelete = async (product: Product) => {
    if (!confirm(`Supprimer "${product.name}" ?`)) return
    setActionId(product.id)
    try {
      await getCsrfCookie()
      await apiCall(`/api/products/${product.id}`, { method: 'DELETE' })
      refetch()
    } catch {
    } finally {
      setActionId(null)
    }
  }

  return (
    <PageShell
      title="Inventaire"
      description="Gérez votre stock de produits."
      action={
        <Button onClick={openCreate} className="gap-2">
          <Plus className="w-4 h-4" />
          Nouveau produit
        </Button>
      }
    >
      {/* ── Low stock warnings ───────────────────────────── */}
      {lowStockProducts.length > 0 && (
        <Alert className="border-amber-200 bg-amber-50">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <AlertDescription className="ml-2 text-amber-800">
            <strong>{lowStockProducts.length} produit(s) en stock faible: </strong>
            {lowStockProducts.map(p => p.name).join(', ')}
          </AlertDescription>
        </Alert>
      )}

      {/* ── Tabs ─────────────────────────────────────────── */}
      <div className="flex gap-1 border-b border-border overflow-x-auto">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`
              px-4 py-2.5 text-sm font-medium whitespace-nowrap
              border-b-2 transition-colors
              ${activeTab === tab.key
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
              }
            `}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Search ───────────────────────────────────────── */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Rechercher un produit..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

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

      {!isLoading && products.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground text-sm">Aucun produit trouvé.</p>
            <Button className="mt-4 gap-2" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Ajouter le premier produit
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Products list ─────────────────────────────────── */}
      {!isLoading && products.length > 0 && (
        <Card>
          <CardContent className="p-0">
            {products.map((product, index) => (
              <div key={product.id}>
                <div className="flex items-center gap-4 px-5 py-4">

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-foreground">
                        {product.name}
                      </p>
                      <Badge variant="secondary" className="text-xs">
                        {product.categoryLabel}
                      </Badge>

                      {/* Stock status badge */}
                      {product.is_out_of_stock ? (
                        <Badge variant="destructive" className="text-xs gap-1">
                          <XCircle className="w-3 h-3" />
                          Rupture
                        </Badge>
                      ) : product.is_low_stock ? (
                        <Badge
                          variant="outline"
                          className="text-xs gap-1 border-amber-300 text-amber-700 bg-amber-50"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          Stock faible
                        </Badge>
                      ) : null}
                    </div>

                    {/* Prices */}
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>Achat: <strong className="text-foreground">{product.buy_price.toFixed(2)} DT</strong></span>
                      <span>Vente: <strong className="text-foreground">{product.sell_price.toFixed(2)} DT</strong></span>
                      <span className="text-emerald-600">
                        Marge: +{product.profit_per_unit.toFixed(2)} DT
                      </span>
                    </div>
                  </div>
                 {/* Description — only shown if it exists */}
                    {product.description && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-sm">
                        {product.description}
                      </p>
                    )}
                  {/* Stock count */}
                  <div className="text-right shrink-0">
                    <p className={`text-lg font-bold ${
                      product.is_out_of_stock ? 'text-destructive' :
                      product.is_low_stock    ? 'text-amber-600' :
                      'text-foreground'
                    }`}>
                      {product.stock_quantity}
                    </p>
                    <p className="text-xs text-muted-foreground">{product.unit}(s)</p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    {/* Adjust stock */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openStockAdjust(product)}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-primary"
                      title="Ajuster le stock"
                    >
                      <PackagePlus className="w-3.5 h-3.5" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEdit(product)}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(product)}
                      disabled={actionId === product.id}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                    >
                      {actionId === product.id
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : <Trash2 className="w-3.5 h-3.5" />
                      }
                    </Button>
                  </div>
                </div>
                {index < products.length - 1 && <Separator />}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* ── Product form dialog ───────────────────────────── */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editTarget ? 'Modifier le produit' : 'Nouveau produit'}
            </DialogTitle>
            <DialogDescription>
              Remplissez les informations du produit.
            </DialogDescription>
          </DialogHeader>

          {formErr !== '' && (
            <Alert variant="destructive">
              <AlertDescription>{formErr}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="prd-name">Nom du produit</Label>
              <Input
                id="prd-name"
                required
                placeholder="ex: Câble USB-C 1m"
                value={name}
                onChange={e => setName(e.target.value)}
                disabled={formLoad}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Catégorie</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRODUCT_CATEGORIES.map(c => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prd-unit">Unité</Label>
                <Input
                  id="prd-unit"
                  placeholder="pièce / ramette"
                  value={unit}
                  onChange={e => setUnit(e.target.value)}
                  disabled={formLoad}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="prd-buy">Prix d'achat (DT)</Label>
                <Input
                  id="prd-buy"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="0.00"
                  value={buyPrice}
                  onChange={e => setBuyPrice(e.target.value)}
                  disabled={formLoad}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prd-sell">Prix de vente (DT)</Label>
                <Input
                  id="prd-sell"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  placeholder="0.00"
                  value={sellPrice}
                  onChange={e => setSellPrice(e.target.value)}
                  disabled={formLoad}
                />
              </div>
            </div>

            {/* Show profit margin live as user types prices */}
            {buyPrice && sellPrice && (
              <p className="text-xs text-emerald-600 font-medium">
                Marge par unité: +{(parseFloat(sellPrice || '0') - parseFloat(buyPrice || '0')).toFixed(2)} DT
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="prd-stock">Stock initial</Label>
                <Input
                  id="prd-stock"
                  type="number"
                  min="0"
                  required
                  placeholder="0"
                  value={stock}
                  onChange={e => setStock(e.target.value)}
                  disabled={formLoad}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prd-min">Alerte stock min</Label>
                <Input
                  id="prd-min"
                  type="number"
                  min="0"
                  required
                  placeholder="5"
                  value={minStock}
                  onChange={e => setMinStock(e.target.value)}
                  disabled={formLoad}
                />
              </div>
              {/* Description / Notes */}
              <div className="space-y-1.5">
                <Label htmlFor="prd-desc">
                  Description
                  <span className="text-muted-foreground font-normal ml-1 text-xs">
                    (optionnel)
                  </span>
                </Label>
                <textarea
                  id="prd-desc"
                  rows={2}
                  placeholder="Détails supplémentaires, référence fournisseur..."
                  value={desc}
                  onChange={e => setDesc(e.target.value)}
                  disabled={formLoad}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none placeholder:text-muted-foreground"
                />
              </div>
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

      {/* ── Stock adjustment dialog ───────────────────────── */}
      <Dialog open={stockOpen} onOpenChange={setStockOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Ajuster le stock</DialogTitle>
            <DialogDescription>
              {stockTarget?.name} — Stock actuel:{' '}
              <strong>{stockTarget?.stock_quantity} {stockTarget?.unit}(s)</strong>
            </DialogDescription>
          </DialogHeader>

          {stockErr !== '' && (
            <Alert variant="destructive">
              <AlertDescription>{stockErr}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleStockAdjust} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="adj">
                Ajustement
                <span className="text-muted-foreground font-normal ml-1">
                  (positif = entrée, négatif = sortie)
                </span>
              </Label>
              <Input
                id="adj"
                type="number"
                required
                placeholder="+10 ou -2"
                value={adjustment}
                onChange={e => setAdjustment(e.target.value)}
                disabled={stockLoad}
                className="text-center text-lg font-mono"
              />
              {/* Show what the new stock will be */}
              {adjustment && stockTarget && (
                <p className="text-xs text-center text-muted-foreground">
                  Nouveau stock:{' '}
                  <strong className="text-foreground">
                    {stockTarget.stock_quantity + parseInt(adjustment || '0')} {stockTarget.unit}(s)
                  </strong>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="stock-note">Note (optionnel)</Label>
              <Input
                id="stock-note"
                placeholder="Livraison reçue, produits abîmés..."
                value={stockNote}
                onChange={e => setStockNote(e.target.value)}
                disabled={stockLoad}
              />
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="outline" className="flex-1"
                onClick={() => setStockOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" className="flex-1" disabled={stockLoad}>
                {stockLoad
                  ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />...</>
                  : 'Confirmer'
                }
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

    </PageShell>
  )
}