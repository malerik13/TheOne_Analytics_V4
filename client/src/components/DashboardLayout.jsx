import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useLocation, useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'

const NAV_TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'orders', label: 'Orders' },
  { value: 'lost-deals', label: 'Lost Deals' },
  { value: 'about', label: 'About' },
  { value: 'updates', label: 'Updates' },
  { value: 'reports', label: 'Alpha Report' },
  { value: 'settings', label: 'Settings' },
]

const TAB_ROUTES = {
  overview: '/',
  orders: '/orders',
  'lost-deals': '/lost-deals',
  about: '/about',
  updates: '/updates',
  reports: '/reports/alpha',
  settings: '/settings',
}

const tabForPath = (pathname) => {
  if (pathname.startsWith('/settings')) return 'settings'
  if (pathname.startsWith('/orders')) return 'orders'
  if (pathname.startsWith('/lost-deals')) return 'lost-deals'
  if (pathname.startsWith('/about')) return 'about'
  if (pathname.startsWith('/updates')) return 'updates'
  if (pathname.startsWith('/pair') || pathname.startsWith('/order')) return 'orders'
  if (pathname.startsWith('/reports')) return 'reports'
  return 'overview'
}


export function DashboardLayout({ children, activeTab, onTabChange }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [isCollapsed, setIsCollapsed] = useState(true)
  const resolvedTab = activeTab || tabForPath(location.pathname)

  const handleTabChange = (value) => {
    const route = TAB_ROUTES[value]
    if (route) {
      navigate(route)
    }
    if (onTabChange) {
      onTabChange(value)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen">
        <aside
          className={cn(
            'flex flex-col border-r border-border bg-card transition-all duration-300 ease-in-out relative group',
            isCollapsed ? 'w-4' : 'w-64'
          )}
        >
          <div className="relative flex-1 flex flex-col overflow-hidden">
            <div className={cn("px-6 py-6 transition-opacity duration-300", isCollapsed ? "opacity-0 invisible" : "opacity-100")}>
              <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground whitespace-nowrap">
                TheOne
              </p>
              <h2 className="mt-2 text-lg font-semibold whitespace-nowrap">SWAPP Console</h2>
              <p className="mt-1 text-xs text-muted-foreground whitespace-nowrap">Analytics Suite</p>
            </div>

            {!isCollapsed && (
              <ScrollArea className="flex-1 px-4 pb-6">
                <div className="rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-xs text-muted-foreground">
                  Data in UTC. Backend: 8002.
                </div>
                <div className="mt-4 space-y-3 text-xs text-muted-foreground">
                  <div className="flex items-center justify-between">
                    <span>Environment</span>
                    <span className="text-foreground">Production</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Latency SLA</span>
                    <span className="text-foreground">15,000 ms</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Status Filter</span>
                    <span className="text-foreground">5, 6</span>
                  </div>
                </div>
              </ScrollArea>
            )}
          </div>

          <div className={cn("flex items-center border-t border-border p-2 transition-all", isCollapsed ? "justify-center px-0 border-none" : "justify-end")}>
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className={cn(
                "flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors",
                isCollapsed ? "h-6 w-full opacity-60 hover:opacity-100" : "h-6 w-6"
              )}
              title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            >
              {isCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <header className="border-b border-border bg-card px-6 py-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
                  TheOne Analytics
                </p>
                <h1 className="mt-2 text-xl font-semibold">Execution Quality Console</h1>
              </div>
              <Tabs value={resolvedTab} onValueChange={handleTabChange}>
                <TabsList className="bg-background/40">
                  {NAV_TABS.map((tab) => (
                    <TabsTrigger key={tab.value} value={tab.value}>
                      {tab.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
          </header>
          <main className="flex-1 overflow-auto py-8">
            <div className="mx-auto w-full max-w-screen-2xl px-[2px]">
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
