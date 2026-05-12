import { useState, useEffect, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { Button }  from '@/components/ui/button'
import { Input }   from '@/components/ui/input'
import { Label }   from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogDescription,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { getCsrfCookie, apiCall } from '@/lib/apiClient'

interface Service {
  id?:         number
  name:        string
  category:    string
  description: string
  price:       number
  unit:        string
  is_active:   boolean
}

interface ServiceFormProps {
  open:     boolean
  onClose:  () => void
  onSaved:  () => void
  initial?: Service   // filled when editing, empty when creating
}

const CATEGORIES = [
  { value: 'tech_repair',  label: 'Réparation' },
  { value: 'tech_install', label: 'Installation' },
  { value: 'tech_config',  label: 'Configuration' },
  { value: 'printing',     label: 'Impression' },
  { value: 'other',        label: 'Autre' },
]

export default function ServiceForm({ open, onClose, onSaved, initial }: ServiceFormProps) {
  const isEditing = !!initial?.id

  // Form state — pre-filled when editing, empty when creating
  const [name,        setName]        = useState('')
  const [category,    setCategory]    = useState('tech_repair')
  const [description, setDescription] = useState('')
  const [price,       setPrice]       = useState('')
  const [unit,        setUnit]        = useState('unité')
  const [isActive,    setIsActive]    = useState(true)
  const [loading,     setLoading]     = useState(false)
  const [error,       setError]       = useState('')

  // When dialog opens for editing — fill fields with existing data
  useEffect(() => {
    if (initial) {
      setName(initial.name)
      setCategory(initial.category)
      setDescription(initial.description ?? '')
      setPrice(String(initial.price))
      setUnit(initial.unit ?? 'unité')
      setIsActive(initial.is_active)
    } else {
      // Reset for new service
      setName('')
      setCategory('tech_repair')
      setDescription('')
      setPrice('')
      setUnit('unité')
      setIsActive(true)
    }
    setError('')
  }, [initial, open])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      await getCsrfCookie()

      const payload = {
        name,
        category,
        description: description || null,
        price:       parseFloat(price),
        unit,
        is_active:   isActive,
      }

      if (isEditing) {
        await apiCall(`/api/services/${initial!.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      } else {
        await apiCall('/api/services', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }

      onSaved()  // tell parent to refetch the list
      onClose()  // close the dialog
    } catch (err: unknown) {
      const msg = err instanceof Object && 'message' in err
        ? String((err as Record<string, unknown>).message)
        : 'Une erreur est survenue.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? 'Modifier le service' : 'Nouveau service'}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? 'Modifiez les informations du service.'
              : 'Ajoutez un nouveau service à votre catalogue.'
            }
          </DialogDescription>
        </DialogHeader>

        {error !== '' && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">

          <div className="space-y-1.5">
            <Label htmlFor="svc-name">Nom du service</Label>
            <Input
              id="svc-name"
              required
              placeholder="ex: Réparation écran laptop"
              value={name}
              onChange={e => setName(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Catégorie</Label>
              {/*
                shadcn Select — controlled with value + onValueChange.
                Never use native <select> with shadcn — the styling breaks.
              */}
              <Select value={category} onValueChange={setCategory} disabled={loading}>
                <SelectTrigger>
                  <SelectValue placeholder="Catégorie" />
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
              <Label htmlFor="svc-unit">Unité</Label>
              <Input
                id="svc-unit"
                placeholder="unité / page / heure"
                value={unit}
                onChange={e => setUnit(e.target.value)}
                disabled={loading}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="svc-price">Prix standard (DT)</Label>
            <Input
              id="svc-price"
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="0.00"
              value={price}
              onChange={e => setPrice(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="svc-desc">Description (optionnel)</Label>
            <textarea
              id="svc-desc"
              rows={2}
              placeholder="Détails supplémentaires..."
              value={description}
              onChange={e => setDescription(e.target.value)}
              disabled={loading}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>

          {/* Active toggle */}
          <div className="flex items-center gap-3 py-1">
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              onClick={() => setIsActive(v => !v)}
              disabled={loading}
              className={`
                relative w-10 h-5 rounded-full transition-colors
                ${isActive ? 'bg-primary' : 'bg-border'}
              `}
            >
              <span className={`
                absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full
                transition-transform ${isActive ? 'translate-x-5' : 'translate-x-0'}
              `} />
            </button>
            <Label className="cursor-pointer" onClick={() => setIsActive(v => !v)}>
              {isActive ? 'Service actif' : 'Service désactivé'}
            </Label>
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="button" variant="outline" className="flex-1"
              onClick={onClose} disabled={loading}>
              Annuler
            </Button>
            <Button type="submit" className="flex-1" disabled={loading}>
              {loading
                ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Enregistrement...</>
                : isEditing ? 'Enregistrer' : 'Créer'
              }
            </Button>
          </div>

        </form>
      </DialogContent>
    </Dialog>
  )
}