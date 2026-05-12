import { useState, useMemo } from 'react'
import { Plus, Pencil, Trash2, EyeOff, Eye, Search, Loader2 } from 'lucide-react'
import { Button }  from '@/components/ui/button'
import { Input }   from '@/components/ui/input'
import { Badge }   from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Card, CardContent, CardHeader, CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import PageShell     from '@/components/PageShell'
import ServiceForm   from '@/components/forms/ServiceForm'
import { useApi }    from '@/hooks/useApi'
import { getCsrfCookie, apiCall } from '@/lib/apiClient'

// ── Types ──────────────────────────────────────────────────────

interface Service {
  id:            number
  name:          string
  category:      string
  categoryLabel: string
  description:   string | null
  price:         number
  unit:          string
  is_active:     boolean
  created_at:    string
}

interface ApiResponse {
  services: Service[]
}

// ── Category tabs config ───────────────────────────────────────

const TABS = [
  { key: '',             label: 'Tous' },
  { key: 'tech_repair',  label: 'Réparation' },
  { key: 'tech_install', label: 'Installation' },
  { key: 'tech_config',  label: 'Configuration' },
  { key: 'printing',     label: 'Impression' },
  { key: 'other',        label: 'Autre' },
]

// ── Component ──────────────────────────────────────────────────

export default function ServicesPage() {
  const [activeTab,    setActiveTab]    = useState('')
  const [search,       setSearch]       = useState('')
  const [formOpen,     setFormOpen]     = useState(false)
  const [editTarget,   setEditTarget]   = useState<Service | undefined>()
  const [actionId,     setActionId]     = useState<number | null>(null)


    // useMemo keeps the params object stable between renders
// It only creates a new object when activeTab or search changes
const params = useMemo(
  () => ({ category: activeTab, search }),
  [activeTab, search]
)

const { data, isLoading, error, refetch } = useApi<ApiResponse>(
  '/api/services',
  params   // ← stable reference
)

  const services = data?.services ?? []

  // ── Toggle active status ───────────────────────────────────────
  const handleToggleActive = async (service: Service) => {
    setActionId(service.id)
    try {
      await getCsrfCookie()
      await apiCall(`/api/services/${service.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !service.is_active }),
      })
      refetch()
    } catch {
      // silently fail — list stays unchanged
    } finally {
      setActionId(null)
    }
  }





  // ── Delete service ─────────────────────────────────────────────
  const handleDelete = async (service: Service) => {
    if (!confirm(`Supprimer "${service.name}" ?`)) return
    setActionId(service.id)
    try {
      await getCsrfCookie()
      await apiCall(`/api/services/${service.id}`, { method: 'DELETE' })
      refetch()
    } catch {
    } finally {
      setActionId(null)
    }
  }

  // ── Open edit dialog ───────────────────────────────────────────
  const handleEdit = (service: Service) => {
    setEditTarget(service)
    setFormOpen(true)
  }

  // ── Open create dialog ─────────────────────────────────────────
  const handleCreate = () => {
    setEditTarget(undefined)
    setFormOpen(true)
  }

  return (
    <PageShell
      title="Catalogue de services"
      description="Gérez vos services tech et impression."
      action={
        <Button onClick={handleCreate} className="gap-2">
          <Plus className="w-4 h-4" />
          Nouveau service
        </Button>
      }
    >
      {/* ── Category tabs ──────────────────────────────────── */}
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

      {/* ── Search ─────────────────────────────────────────── */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Rechercher un service..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* ── Error ──────────────────────────────────────────── */}
      {error !== '' && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* ── Loading ────────────────────────────────────────── */}
      {isLoading && (
        <div className="flex items-center gap-2 py-8 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Chargement...</span>
        </div>
      )}

      {/* ── Empty state ────────────────────────────────────── */}
      {!isLoading && services.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground text-sm">
              Aucun service trouvé.
            </p>
            <Button className="mt-4 gap-2" onClick={handleCreate}>
              <Plus className="w-4 h-4" />
              Créer le premier service
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ── Services list ──────────────────────────────────── */}
      {!isLoading && services.length > 0 && (
        <Card>
          <CardContent className="p-0">
            {services.map((service, index) => (
              <div key={service.id}>
                <div className={`
                  flex items-center gap-4 px-5 py-4
                  ${!service.is_active ? 'opacity-50' : ''}
                `}>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-foreground">
                        {service.name}
                      </p>
                      <Badge variant="secondary" className="text-xs">
                        {service.categoryLabel}
                      </Badge>
                      {!service.is_active && (
                        <Badge variant="outline" className="text-xs text-muted-foreground">
                          Désactivé
                        </Badge>
                      )}
                    </div>
                    {service.description && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {service.description}
                      </p>
                    )}
                  </div>

                  {/* Price */}
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold text-foreground">
                      {service.price.toFixed(2)} DT
                    </p>
                    <p className="text-xs text-muted-foreground">
                      par {service.unit}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    {/* Toggle active */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleToggleActive(service)}
                      disabled={actionId === service.id}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                      title={service.is_active ? 'Désactiver' : 'Activer'}
                    >
                      {actionId === service.id
                        ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        : service.is_active
                          ? <EyeOff className="w-3.5 h-3.5" />
                          : <Eye    className="w-3.5 h-3.5" />
                      }
                    </Button>

                    {/* Edit */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEdit(service)}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                      title="Modifier"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>

                    {/* Delete */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(service)}
                      disabled={actionId === service.id}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                      title="Supprimer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                {index < services.length - 1 && <Separator />}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Service form dialog */}
      <ServiceForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={refetch}
        initial={editTarget ? { ...editTarget, description: editTarget.description ?? '' } : undefined}
      />
    </PageShell>
  )
}