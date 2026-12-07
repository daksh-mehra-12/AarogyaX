import * as React from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/components/theme-provider";
import { canSeeNavItem, ROLE_LABELS, ROLE_COLORS, AppRole } from "@/lib/access";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarHeader,
  SidebarMenu, SidebarMenuItem, SidebarMenuButton,
  SidebarProvider,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard,
  AlertTriangle, BarChart3, Settings, LogOut,
  Plus, FileBarChart, Bot, Sun, Moon, Biohazard, Users, Menu, X
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { WorkspaceBreadcrumbs } from "@/components/workspace-breadcrumbs";
import { GlobalPatientSearch } from "@/components/global-patient-search";

const ALL_NAV = [
  { name: "Dashboard",       href: "/dashboard",   icon: LayoutDashboard },
  { name: "Patient Records", href: "/patients",    icon: Users },
  { name: "Add AMR Record",  href: "/amr/new",     icon: Plus },
  { name: "AMR History",     href: "/amr-history", icon: Biohazard },
  { name: "ADR Reporting",   href: "/adr",         icon: AlertTriangle },
  { name: "AI Assistant",    href: "/ai",          icon: Bot },
  { name: "Stewardship",     href: "/stewardship", icon: BarChart3 },
  { name: "Reports",         href: "/reports",     icon: FileBarChart },
  { name: "Settings",        href: "/settings",    icon: Settings },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [location, setLocation] = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const { toast } = useToast();

  React.useEffect(() => {
    setMobileNavOpen(false);
  }, [location]);

  const role = (user?.role as AppRole) || "intern";
  const roleLabel = ROLE_LABELS[role] ?? role;
  const roleColor = ROLE_COLORS[role] ?? "#2563eb";
  const navigation = ALL_NAV.filter(item => canSeeNavItem(role, item.href));

  const handleLogout = () => {
    logout();
    toast({ title: "Logged out", description: "You have successfully signed out of Aarogya X." });
  };

  const handleThemeToggle = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    toast({ title: `${nextTheme === "dark" ? "Dark" : "Light"} Mode enabled` });
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background text-foreground font-sans transition-colors duration-200">

        {/* ── Mobile Slide-Over Navigation Drawer ── */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-50 w-64 max-w-[82vw] bg-sidebar dark:bg-[#121212] border-r border-sidebar-border flex flex-col min-h-screen shadow-xl">
              <div className="px-4 py-3.5 border-b border-sidebar-border flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src="/logo.jpg"
                    alt="Aarogya X Logo"
                    className="h-8 w-8 rounded-full object-cover border border-primary/20 shrink-0"
                  />
                  <span className="font-bold text-sm text-foreground truncate">Aarogya X</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation menu"
                  className="h-8 w-8 shrink-0"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="px-3 py-4 flex-1 overflow-y-auto">
                <ul className="space-y-1 list-none p-0 m-0">
                  {navigation.map((item) => {
                    const isActive =
                      item.href === "/cases/new"
                        ? location === "/cases/new"
                        : item.href === "/cases"
                        ? location.startsWith("/cases") && !location.startsWith("/cases/new")
                        : location.startsWith(item.href);
                    return (
                      <li key={`mobile-${item.name}`}>
                        <button
                          type="button"
                          onClick={() => {
                            setLocation(item.href);
                            setMobileNavOpen(false);
                          }}
                          className={
                            isActive
                              ? "bg-primary/10 text-primary font-semibold rounded-md px-3 py-2 text-sm flex items-center gap-3 w-full text-left transition-colors"
                              : "text-muted-foreground hover:bg-accent hover:text-accent-foreground rounded-md px-3 py-2 text-sm font-medium flex items-center gap-3 w-full text-left transition-colors"
                          }
                        >
                          <item.icon className={`h-4 w-4 shrink-0 ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                          <span className="truncate whitespace-nowrap">{item.name}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className="p-4 border-t border-sidebar-border bg-card/60 dark:bg-[#141414]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="h-8 w-8 rounded-full text-white flex items-center justify-center text-xs font-bold shrink-0" style={{ backgroundColor: roleColor }}>
                      {user?.name?.[0]?.toUpperCase() || "U"}
                    </div>
                    <div className="flex flex-col leading-none min-w-0">
                      <span className="text-xs font-semibold text-foreground truncate">{user?.name}</span>
                      <span className="text-[11px] font-medium truncate mt-0.5" style={{ color: roleColor }}>{roleLabel}</span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleLogout}
                    title="Log out"
                    aria-label="Log out"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 rounded-md"
                  >
                    <LogOut className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* ── Desktop Sidebar ── */}
        <Sidebar className="hidden lg:flex bg-sidebar dark:bg-[#121212] border-r border-sidebar-border w-64 shrink-0 flex-col">

          {/* Header & Brand Logo */}
          <SidebarHeader className="px-5 py-4 border-b border-sidebar-border">
            <div className="flex items-center gap-3">
              <img
                src="/logo.jpg"
                alt="Aarogya X Logo"
                className="h-10 w-10 rounded-full object-cover shadow-sm border border-primary/20 shrink-0"
              />
              <div className="flex flex-col leading-tight">
                <span className="font-bold text-base text-foreground tracking-tight">Aarogya X</span>
                <span className="text-[11px] font-medium text-muted-foreground">Predict • Prevent • Protect</span>
              </div>
            </div>
          </SidebarHeader>

          {/* Nav Links */}
          <SidebarContent className="px-3 py-4 flex-1">
            <SidebarMenu className="space-y-1">
              {navigation.map((item) => {
                const isActive =
                  item.href === "/cases/new"
                    ? location === "/cases/new"
                    : item.href === "/cases"
                    ? location.startsWith("/cases") && !location.startsWith("/cases/new")
                    : location.startsWith(item.href);
                return (
                  <SidebarMenuItem key={item.name}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => setLocation(item.href)}
                      tooltip={item.name}
                      className={
                        isActive
                          ? "bg-primary/10 text-primary font-bold border-l-4 border-primary rounded-r-md px-3 py-2 text-sm flex items-center gap-3 w-full transition-all shadow-xs"
                          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground rounded-md px-3 py-2 text-sm font-medium flex items-center gap-3 w-full transition-colors"
                      }
                    >
                      <item.icon className={`h-4 w-4 shrink-0 ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                      <span className="truncate whitespace-nowrap">{item.name}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>

          {/* User Footer */}
          <SidebarFooter className="p-4 border-t border-sidebar-border bg-card/60 dark:bg-[#141414]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-full text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-xs" style={{ backgroundColor: roleColor }}>
                  {user?.name?.[0]?.toUpperCase() || "U"}
                </div>
                <div className="flex flex-col leading-none min-w-0">
                  <span className="text-xs font-semibold text-foreground truncate">{user?.name}</span>
                  <span className="text-[11px] font-medium truncate mt-0.5" style={{ color: roleColor }}>{roleLabel}</span>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleLogout}
                title="Log out"
                aria-label="Log out"
                className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 rounded-md"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* ── Main Workspace ── */}
        <div className="flex flex-1 flex-col min-w-0 bg-background dark:bg-[#0B0B0B]">
          {/* Top Header Bar */}
          <header className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 border-b border-border bg-card/80 dark:bg-[#141414] backdrop-blur-xs shrink-0 sticky top-0 z-20">
            <div className="flex items-center gap-2 min-w-0 shrink">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden h-9 w-9 shrink-0 rounded-md border-border"
              >
                <Menu className="h-4 w-4" />
              </Button>
              <WorkspaceBreadcrumbs />
            </div>

            {/* Global Patient Search Bar */}
            <div className="hidden md:flex flex-1 justify-center max-w-md mx-auto">
              <GlobalPatientSearch />
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Light/Dark Toggle */}
              <Button
                variant="outline"
                size="icon"
                onClick={handleThemeToggle}
                title="Toggle Theme"
                aria-label="Toggle Theme"
                className="h-9 w-9 rounded-md border-border bg-card dark:bg-[#181818] text-foreground hover:bg-accent"
              >
                {theme === "dark" ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
              </Button>
              
              {/* Healthcare Role Badge */}
              <span
                className="hidden sm:inline-block text-xs font-semibold px-2.5 py-1 rounded-full border shadow-xs whitespace-nowrap"
                style={{
                  backgroundColor: `${roleColor}15`,
                  color: roleColor,
                  borderColor: `${roleColor}40`
                }}
              >
                {roleLabel || "Clinical Portal"}
              </span>
            </div>
          </header>

          {/* Page Content Container */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
