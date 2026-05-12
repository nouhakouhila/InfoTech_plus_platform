
import { type ReactNode } from 'react'

interface PageShellProps {
  title:       string
  description: string
  action?:     ReactNode   // optional button in the top right
  children:    ReactNode
}

export default function PageShell({
  title, description, action, children
}: PageShellProps) {
  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{title}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{description}</p>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </div>
  )
}