"use client"

import { useMenu, useLogout, useGetIdentity } from "@refinedev/core"
import { NavLink, useLocation } from "react-router"
import {
  Sidebar as ShadcnSidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  LayoutDashboard,
  FileText,
  Wrench,
  LogOut,
  ChevronUp,
  ShieldCheck,
  Users,
  Shield,
  Package, ShoppingCart, Receipt,
  TrendingDown, BarChart,
  BarChart3
  
} from "lucide-react"
import type { ReactNode } from "react"

interface AuthUser {
  id: number
  name: string
  email: string
  role: string
  avatar: string
}

// Map resource name → icon
// Add an entry here whenever you add a new resource in App.tsx
const ICONS: Record<string, ReactNode> = {
  dashboard: <LayoutDashboard className="w-4 h-4" />,
  team:      <Users           className="w-4 h-4" />,
  'activity-log': <Shield        className="w-4 h-4" />,
   security:     <ShieldCheck     className="w-4 h-4" />,
   services:      <Wrench          className="w-4 h-4" />,
  inventory:     <Package         className="w-4 h-4" />,
  'new-sale':    <ShoppingCart    className="w-4 h-4" />,
  transactions:  <Receipt         className="w-4 h-4" />,
  expenses:      <TrendingDown    className="w-4 h-4" />,
  statistics:    <BarChart3       className="w-4 h-4" />,
  
}

export function Sidebar() {
  const { mutate: logout }  = useLogout()
  const { data: user }      = useGetIdentity<AuthUser>()
  const { menuItems }       = useMenu()
  const { pathname }        = useLocation()

  return (
    <ShadcnSidebar>

      {/* ── Brand header ─────────────────────────────── */}
      <SidebarHeader className="border-b border-sidebar-border px-4 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-sidebar-primary flex-shrink-0">
            <ShieldCheck className="w-4 h-4 text-sidebar-primary-foreground" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-sidebar-foreground leading-none">
              Infotech+
            </span>
            <span className="text-xs text-sidebar-foreground/60 mt-0.5">
              Admin Panel
            </span>
          </div>
        </div>
      </SidebarHeader>

      {/* ── Navigation links ─────────────────────────── */}
      {/* menuItems is built automatically from the resources array in App.tsx */}
    <SidebarContent>
  {/* ── Business section ──────────────────────────── */}
  <SidebarGroup>
    <SidebarGroupLabel>Activité</SidebarGroupLabel>
    <SidebarMenu>
      {menuItems
        .filter(item => [
          'dashboard', 'new-sale', 'transactions',
          'services', 'inventory', 'expenses', 'statistics'
        ].includes(item.name))
        .map((item) => {
          const route    = item.route ?? '/'
          const isActive = pathname === route
          return (
            <SidebarMenuItem key={item.key}>
              <SidebarMenuButton asChild isActive={isActive}>
                <NavLink to={route}>
                  {ICONS[item.name] ?? <LayoutDashboard className="w-4 h-4" />}
                  <span>{item.label}</span>
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        })}
    </SidebarMenu>
  </SidebarGroup>

  {/* ── Admin section ─────────────────────────────── */}
  <SidebarGroup>
    <SidebarGroupLabel>Administration</SidebarGroupLabel>
    <SidebarMenu>
      {menuItems
        .filter(item => [
          'team', 'activity-log', 'security'
        ].includes(item.name))
        .map((item) => {
          const route    = item.route ?? '/'
          const isActive = pathname === route
          return (
            <SidebarMenuItem key={item.key}>
              <SidebarMenuButton asChild isActive={isActive}>
                <NavLink to={route}>
                  {ICONS[item.name] ?? <LayoutDashboard className="w-4 h-4" />}
                  <span>{item.label}</span>
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )
        })}
    </SidebarMenu>
  </SidebarGroup>
</SidebarContent>

      {/* ── User profile footer ───────────────────────── */}
      <SidebarFooter className="border-t border-sidebar-border p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            {/*
              DropdownMenu wraps the user button.
              side="top" makes the popup open upward since we're at the bottom.
              align="end" aligns it to the right edge.
            */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton className="h-12 w-full">
                  <Avatar className="w-7 h-7 rounded-md flex-shrink-0">
                    <AvatarImage src={user?.avatar} alt={user?.name ?? "User"} />
                    {/*
                      AvatarFallback shows when the image fails to load.
                      We show the first 2 letters of the name in uppercase.
                      e.g. "Admin" → "AD"
                    */}
                    <AvatarFallback className="rounded-md bg-primary text-primary-foreground text-xs font-medium">
                      {user?.name?.slice(0, 2).toUpperCase() ?? "IN"}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex flex-col items-start text-xs leading-tight overflow-hidden">
                    <span className="font-medium text-sidebar-foreground truncate w-full">
                      {user?.name ?? "Admin"}
                    </span>
                    <span className="text-sidebar-foreground/60 truncate w-full">
                      {user?.email ?? ""}
                    </span>
                  </div>

                  <ChevronUp className="ml-auto w-4 h-4 text-sidebar-foreground/40 flex-shrink-0" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>

              <DropdownMenuContent side="top" align="end" className="w-52">
                <div className="px-2 py-1.5">
                  <p className="text-xs font-medium truncate">{user?.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive cursor-pointer"
                  onClick={() => logout()}
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

    </ShadcnSidebar>
  )
}