import { Refine, Authenticated } from "@refinedev/core"
import { DevtoolsPanel, DevtoolsProvider } from "@refinedev/devtools"
import { RefineKbar, RefineKbarProvider } from "@refinedev/kbar"
import { useState, useEffect } from 'react' 
import routerProvider, {
  DocumentTitleHandler,
  UnsavedChangesNotifier,
} from "@refinedev/react-router"
import { BrowserRouter, Route, Routes, Outlet, Navigate } from "react-router"
import "./App.css"

import { Toaster }                  from "./components/refine-ui/notification/toaster"
import { useNotificationProvider }  from "./components/refine-ui/notification/use-notification-provider"
import { ThemeProvider }            from "./components/refine-ui/theme/theme-provider"
import { Layout }                   from "./components/refine-ui/layout/layout"
import { authProvider }             from "./providers/authProvider"
import { dataProvider }             from "./providers/data"

// Pages
import LoginPage          from "./pages/auth/LoginPage"
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage"
import ResetPasswordPage  from "./pages/auth/ResetPasswordPage"
import DashboardPage      from "./pages/DashboardPage"
import RegisterPage from './pages/auth/RegisterPage'
import TeamPage from './pages/TeamPage'
import LoadingScreen         from './components/LoadingScreen'
import ActivityLogPage from './pages/ActivityLogPage'
import SecurityPage from './pages/SecurityPage'
import ServicesPage from './pages/ServicePage'
import InventoryPage from './pages/InventoryPage'
import NewSalePage from './pages/NewSalePage'
import TransactionsPage from './pages/TransactionsPage'
import ExpensesPage     from './pages/ExpensesPage'
import StatisticsPage   from './pages/StatisticsPage'


// ── AppContent: separated so Refine context is available ──
// We need to be INSIDE <Refine> to use Refine hooks like useIsAuthenticated.
// That's why we split it into a child component.
function AppContent() {
  const [isInitializing, setIsInitializing] = useState(true)

  useEffect(() => {
    // Show the loading screen for at least 1.2 seconds.
    // Why minimum time? Without it, the screen flashes for 50ms
    // on fast connections — which looks like a glitch, not a feature.
    // 1.2s is long enough to feel intentional, short enough not to annoy.
    const timer = setTimeout(() => {
      setIsInitializing(false)
    }, 1200)

    // Cleanup: if the component unmounts before the timer fires,
    // cancel the timer to prevent a state update on an unmounted component.
    return () => clearTimeout(timer)
  }, [])

  // Show loading screen on first load
  if (isInitializing) {
    return <LoadingScreen />
  }

  return (
    <Routes>
      {/* ── Public routes ── */}
      <Route path="/login"           element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password"  element={<ResetPasswordPage />} />
      <Route path="/register"        element={<RegisterPage />} />
      {/* ── Protected routes ── */}
      <Route element={<ProtectedLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/team"      element={<TeamPage />} />
        <Route path="/activity-log" element={<ActivityLogPage />} />
          <Route path="/security" element={<SecurityPage />} />
          <Route path="/services"     element={<ServicesPage />} />
          <Route path="/inventory"    element={<InventoryPage />} />
          <Route path="/new-sale"     element={<NewSalePage />} />
          <Route path="/transactions" element={<TransactionsPage />} /> 
          <Route path="/expenses"     element={<ExpensesPage />} /> 
           <Route path="/statistics"   element={<StatisticsPage />} /> 

      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}


// ProtectedLayout:
// Authenticated checks authProvider.check() before rendering anything inside.
// If check() fails → fallback renders → user sent to /login.
// Layout is Refine's generated shell (sidebar + header + main).
// Outlet renders whichever child route is currently matched.
function ProtectedLayout() {
  
  return (
    <Authenticated key="protected" fallback={<Navigate to="/login" replace />}>
      <Layout>
        <Outlet />
      </Layout>
    </Authenticated>
  )
}

function App() {
  return (
    <BrowserRouter>
      <RefineKbarProvider>
        <ThemeProvider>
          <DevtoolsProvider>
            <Refine
              authProvider={authProvider}
              dataProvider={dataProvider}
              notificationProvider={useNotificationProvider()}
              routerProvider={routerProvider}
             resources={[
                { name: 'dashboard',    list: '/dashboard',    meta: { label: 'Tableau de bord' } },
                { name: 'new-sale',     list: '/new-sale',     meta: { label: 'Nouvelle vente'  } },
                { name: 'transactions', list: '/transactions', meta: { label: 'Transactions'    } },
                { name: 'services',     list: '/services',     meta: { label: 'Services'        } },
                { name: 'inventory',    list: '/inventory',    meta: { label: 'Inventaire'      } },
                { name: 'expenses',     list: '/expenses',     meta: { label: 'Dépenses'        } },
                { name: 'statistics',   list: '/statistics',   meta: { label: 'Statistiques'    } },
                // Separator — admin section below
                { name: 'team',         list: '/team',         meta: { label: 'Équipe'          } },
                { name: 'activity-log', list: '/activity-log', meta: { label: 'Journal'         } },
                { name: 'security',     list: '/security',     meta: { label: 'Sécurité'        } },
                ]}
              options={{
                syncWithLocation: true,
                warnWhenUnsavedChanges: true,
                disableTelemetry: true,
              }}
            >
             
              <AppContent />
              <Toaster />
              <RefineKbar />
              <UnsavedChangesNotifier />
              <DocumentTitleHandler />
            </Refine>
            <DevtoolsPanel />
          </DevtoolsProvider>
        </ThemeProvider>
      </RefineKbarProvider>
    </BrowserRouter>
  )
}

export default App