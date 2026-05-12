import { useState, useEffect, useRef } from 'react'
import {
  Search, Plus, Trash2, ShoppingCart,
  Wrench, Package, Loader2, CheckCircle2,
} from 'lucide-react'
import { Button }  from '@/components/ui/button'
import { Input }   from '@/components/ui/input'
import { Label }   from '@/components/ui/label'
import { Badge }   from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import PageShell     from '@/components/PageShell'
import { apiCall, getCsrfCookie } from '@/lib/apiClient'

// ── Types ──────────────────────────────────────────────────────

interface Service {
  id: number; name: string; category: string;
  categoryLabel: string; price: number; unit: string;
}

interface Product {
  id: number; name: string; category: string;
  categoryLabel: string; sell_price: number;
  buy_price: number; stock_quantity: number; unit: string;
  is_out_of_stock: boolean;
}

// An item in the current sale cart
interface CartItem {
  id:        number
  type:      'service' | 'product'
  name:      string
  unit:      string
  buy_price: number
  quantity:  number
  unit_price:number    // editable — might differ from catalog
}

// ── Component ──────────────────────────────────────────────────

export default function NewSalePage() {
  const [search,       setSearch]       = useState('')
  const [searchResults,setSearchResults]= useState<(Service | Product)[]>([])
  const [searchLoading,setSearchLoading]= useState(false)
  const [cart,         setCart]         = useState<CartItem[]>([])
  const [clientName,   setClientName]   = useState('')
  const [clientPhone,  setClientPhone]  = useState('')
  const [notes,        setNotes]        = useState('')
  const [saveLoading,  setSaveLoading]  = useState(false)
  const [saveError,    setSaveError]    = useState('')
  const [saveSuccess,  setSaveSuccess]  = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  // ── Search services and products ──────────────────────────────
  // We search both services and products and combine the results
  // debounce: wait 300ms after user stops typing before searching
  useEffect(() => {
    if (search.trim().length < 1) {
      setSearchResults([])
      return
    }

    const timer = setTimeout(async () => {
      setSearchLoading(true)
      try {
        const [svcRes, prdRes] = await Promise.all([
          apiCall<{ services: Service[] }>(`/api/services?search=${encodeURIComponent(search)}&active=true`),
          apiCall<{ products: Product[] }>(`/api/products?search=${encodeURIComponent(search)}&active=true`),
        ])
        // Combine and tag each result with its type
        const combined = [
          ...(svcRes.services ?? []).map(s => ({ ...s, _type: 'service' as const })),
          ...(prdRes.products ?? []).map(p => ({ ...p, _type: 'product' as const })),
        ]
        setSearchResults(combined)
      } catch {
        setSearchResults([])
      } finally {
        setSearchLoading(false)
      }
    }, 300) // 300ms debounce

    return () => clearTimeout(timer)
  }, [search])

  // ── Add item to cart ───────────────────────────────────────────
  const addToCart = (item: any) => {
    const type = item._type as 'service' | 'product'
    const price = type === 'service' ? item.price : item.sell_price

    // Check if already in cart — if so, increment quantity
    const existingIndex = cart.findIndex(
      c => c.id === item.id && c.type === type
    )

    if (existingIndex >= 0) {
      const updated = [...cart]
      updated[existingIndex].quantity += 1
      setCart(updated)
    } else {
      // Add new item to cart
      setCart(prev => [...prev, {
        id:         item.id,
        type,
        name:       item.name,
        unit:       item.unit,
        buy_price:  type === 'product' ? item.buy_price : 0,
        quantity:   1,
        unit_price: price,
      }])
    }

    // Clear search after adding
    setSearch('')
    setSearchResults([])
    searchRef.current?.focus()
  }

  // ── Update cart item ───────────────────────────────────────────
  const updateCartItem = (index: number, field: 'quantity' | 'unit_price', value: number) => {
    const updated = [...cart]
    updated[index] = { ...updated[index], [field]: value }
    setCart(updated)
  }

  // ── Remove cart item ───────────────────────────────────────────
  const removeCartItem = (index: number) => {
    setCart(prev => prev.filter((_, i) => i !== index))
  }

  // ── Calculate totals ───────────────────────────────────────────
  const totalRevenue = cart.reduce(
    (sum, item) => sum + item.quantity * item.unit_price, 0
  )
  const totalCost = cart.reduce(
    (sum, item) => sum + item.quantity * item.buy_price, 0
  )
  const totalProfit = totalRevenue - totalCost

  // ── Save the sale ──────────────────────────────────────────────
  const handleSave = async () => {
    if (cart.length === 0) return
    setSaveLoading(true)
    setSaveError('')
    setSaveSuccess(false)

    try {
      await getCsrfCookie()
      await apiCall('/api/transactions', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map(item => ({
            type:       item.type,
            id:         item.id,
            quantity:   item.quantity,
            unit_price: item.unit_price,
          })),
          client_name:  clientName  || null,
          client_phone: clientPhone || null,
          notes:        notes       || null,
        }),
      })

      // Success — reset everything
      setCart([])
      setClientName('')
      setClientPhone('')
      setNotes('')
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 4000)

    } catch (err: unknown) {
      const msg = err instanceof Object && 'message' in err
        ? String((err as Record<string, unknown>).message)
        : 'Erreur lors de l\'enregistrement.'
      setSaveError(msg)
    } finally {
      setSaveLoading(false)
    }
  }

  return (
    <PageShell
      title="Nouvelle vente"
      description="Enregistrez une vente de service ou de produit."
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── LEFT: Search + results ──────────────────────── */}
        <div className="lg:col-span-2 space-y-4">

          {/* Search input */}
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="space-y-1.5">
                <Label htmlFor="sale-search">
                  Rechercher un service ou produit
                </Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  {searchLoading && (
                    <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />
                  )}
                  <Input
                    id="sale-search"
                    ref={searchRef}
                    placeholder="Tapez le nom du service ou produit..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="pl-9 pr-9"
                    autoFocus
                    autoComplete="off"
                  />
                </div>
              </div>

              {/* Search results dropdown */}
              {searchResults.length > 0 && (
                <div className="mt-2 border border-border rounded-lg overflow-hidden">
                  {searchResults.map((item: any, i) => {
                    const isService = item._type === 'service'
                    const price = isService ? item.price : item.sell_price
                    const isOutOfStock = !isService && item.is_out_of_stock

                    return (
                      <div key={`${item._type}-${item.id}`}>
                        <button
                          type="button"
                          onClick={() => !isOutOfStock && addToCart(item)}
                          disabled={isOutOfStock}
                          className={`
                            w-full flex items-center gap-3 px-4 py-3 text-left
                            hover:bg-accent transition-colors
                            ${isOutOfStock ? 'opacity-50 cursor-not-allowed' : ''}
                          `}
                        >
                          {/* Icon — service or product */}
                          <div className={`
                            w-8 h-8 rounded-lg flex items-center justify-center shrink-0
                            ${isService ? 'bg-blue-50' : 'bg-violet-50'}
                          `}>
                            {isService
                              ? <Wrench  className="w-4 h-4 text-blue-600" />
                              : <Package className="w-4 h-4 text-violet-600" />
                            }
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {item.categoryLabel}
                              {!isService && ` · Stock: ${item.stock_quantity} ${item.unit}(s)`}
                              {isOutOfStock && ' · RUPTURE DE STOCK'}
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            <p className="text-sm font-semibold text-foreground">
                              {price.toFixed(2)} DT
                            </p>
                            <p className="text-xs text-muted-foreground">
                              par {item.unit}
                            </p>
                          </div>

                          <Plus className="w-4 h-4 text-muted-foreground shrink-0" />
                        </button>
                        {i < searchResults.length - 1 && <Separator />}
                      </div>
                    )
                  })}
                </div>
              )}

              {/* No results */}
              {search.length > 0 && searchResults.length === 0 && !searchLoading && (
                <p className="text-xs text-muted-foreground mt-2 text-center py-2">
                  Aucun résultat pour "{search}"
                </p>
              )}
            </CardContent>
          </Card>

          {/* Cart items */}
          {cart.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-primary" />
                  Articles ({cart.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {cart.map((item, index) => (
                  <div key={index}>
                    <div className="flex items-center gap-3 px-5 py-3">

                      {/* Item type icon */}
                      <div className={`
                        w-8 h-8 rounded-lg flex items-center justify-center shrink-0
                        ${item.type === 'service' ? 'bg-blue-50' : 'bg-violet-50'}
                      `}>
                        {item.type === 'service'
                          ? <Wrench  className="w-4 h-4 text-blue-600" />
                          : <Package className="w-4 h-4 text-violet-600" />
                        }
                      </div>

                      {/* Name */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.type === 'service' ? 'Service' : 'Produit'}
                        </p>
                      </div>

                      {/* Quantity input */}
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 w-7 p-0"
                          onClick={() => item.quantity > 1 && updateCartItem(index, 'quantity', item.quantity - 1)}
                        >
                          −
                        </Button>
                        <span className="w-8 text-center text-sm font-medium">
                          {item.quantity}
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 w-7 p-0"
                          onClick={() => updateCartItem(index, 'quantity', item.quantity + 1)}
                        >
                          +
                        </Button>
                      </div>

                      {/* Unit price — editable */}
                      <div className="w-24 shrink-0">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.unit_price}
                          onChange={e => updateCartItem(
                            index, 'unit_price', parseFloat(e.target.value) || 0
                          )}
                          className="h-8 text-center text-sm font-mono"
                        />
                      </div>

                      {/* Line total */}
                      <div className="w-20 text-right shrink-0">
                        <p className="text-sm font-semibold text-foreground">
                          {(item.quantity * item.unit_price).toFixed(2)} DT
                        </p>
                      </div>

                      {/* Remove */}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive shrink-0"
                        onClick={() => removeCartItem(index)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>

                    </div>
                    {index < cart.length - 1 && <Separator />}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Empty cart hint */}
          {cart.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
              <ShoppingCart className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm">
                Recherchez un service ou produit pour commencer
              </p>
            </div>
          )}
        </div>

        {/* ── RIGHT: Summary + client ─────────────────────── */}
        <div className="space-y-4">

          {/* Order summary */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Récapitulatif</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">

              {cart.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-2">
                  Aucun article
                </p>
              ) : (
                <>
                  {cart.map((item, i) => (
                    <div key={i} className="flex justify-between text-xs">
                      <span className="text-muted-foreground truncate max-w-[130px]">
                        {item.name} × {item.quantity}
                      </span>
                      <span className="font-medium shrink-0 ml-2">
                        {(item.quantity * item.unit_price).toFixed(2)} DT
                      </span>
                    </div>
                  ))}

                  <Separator />

                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold text-foreground">Total</span>
                      <span className="font-bold text-foreground text-base">
                        {totalRevenue.toFixed(2)} DT
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Coût</span>
                      <span>{totalCost.toFixed(2)} DT</span>
                    </div>
                    <div className="flex justify-between text-xs text-emerald-600 font-medium">
                      <span>Bénéfice</span>
                      <span>+{totalProfit.toFixed(2)} DT</span>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Client info — optional */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Client
                <span className="font-normal text-muted-foreground ml-1 text-sm">
                  (optionnel)
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="client-name" className="text-xs">Nom</Label>
                <Input
                  id="client-name"
                  placeholder="Nom du client"
                  value={clientName}
                  onChange={e => setClientName(e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="client-phone" className="text-xs">Téléphone</Label>
                <Input
                  id="client-phone"
                  placeholder="+216 XX XXX XXX"
                  value={clientPhone}
                  onChange={e => setClientPhone(e.target.value)}
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sale-notes" className="text-xs">Notes</Label>
                <textarea
                  id="sale-notes"
                  rows={2}
                  placeholder="Notes internes..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
              </div>
            </CardContent>
          </Card>

          {/* Error / success */}
          {saveError !== '' && (
            <Alert variant="destructive">
              <AlertDescription>{saveError}</AlertDescription>
            </Alert>
          )}

          {saveSuccess && (
            <Alert className="border-green-200 bg-green-50 text-green-800">
              <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
              <AlertDescription className="ml-2">
                Vente enregistrée avec succès !
              </AlertDescription>
            </Alert>
          )}

          {/* Save button */}
          <Button
            className="w-full gap-2"
            size="lg"
            onClick={handleSave}
            disabled={cart.length === 0 || saveLoading}
          >
            {saveLoading
              ? <><Loader2 className="w-4 h-4 animate-spin" />Enregistrement...</>
              : <><ShoppingCart className="w-4 h-4" />Enregistrer la vente — {totalRevenue.toFixed(2)} DT</>
            }
          </Button>

        </div>
      </div>
    </PageShell>
  )
}