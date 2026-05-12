"use client"

import { SidebarTrigger } from "@/components/ui/sidebar"
import { Separator }      from "@/components/ui/separator"
import { Badge }          from "@/components/ui/badge"

export function Header() {
  return (
    <header className="flex items-center gap-3 h-14 px-4 border-b border-border bg-background flex-shrink-0">
      {/*
        SidebarTrigger is provided by shadcn/sidebar.
        It is a button that toggles the sidebar open/collapsed.
        No props needed — it reads SidebarProvider's state automatically.
      */}
      <SidebarTrigger className="text-muted-foreground hover:text-foreground" />

      {/* Visual divider between trigger and the badge */}
      <Separator orientation="vertical" className="h-5" />

      <Badge variant="secondary" className="text-xs font-normal">
        Admin
      </Badge>

      {/*
        ml-auto pushes everything after it to the right.
        Add notifications bell, dark mode toggle, etc. here later.
      */}
      <div className="ml-auto" />
    </header>
  )
}