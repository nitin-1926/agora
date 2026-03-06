import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Home,
  Compass,
  FlaskConical,
  LayoutDashboard,
  BookOpen,
  FolderOpen,
  History,
  Coins,
  Wallet,
  Plus,
  X,
} from "lucide-react";

interface AppSidebarProps {
  open: boolean;
  onClose: () => void;
}

const navItems = [
  { href: "/", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/run", label: "Playground", icon: FlaskConical },
  { type: "separator" as const, label: "Dashboard" },
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/prompts", label: "My Content", icon: BookOpen },
  { href: "/dashboard/collections", label: "Collections", icon: FolderOpen },
  { type: "separator" as const, label: "Activity" },
  { href: "/run-history", label: "Run History", icon: History },
  { href: "/credits", label: "Credits", icon: Coins },
  { href: "/payouts", label: "Payouts", icon: Wallet },
];

export function AppSidebar({ open, onClose }: AppSidebarProps) {
  const [location] = useLocation();
  const { isAuthenticated } = useAuth();

  const { data: balanceData } = useQuery<{ balance: number }>({
    queryKey: ["/api/credits/balance"],
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) return null;

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
          data-testid="sidebar-overlay"
        />
      )}

      <aside
        className={`fixed top-14 left-0 bottom-0 w-56 bg-background border-r z-40 transition-transform duration-200 overflow-y-auto
          ${open ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0 lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)]`}
        data-testid="app-sidebar"
      >
        <div className="p-3 space-y-1">
          <div className="lg:hidden flex justify-end mb-2">
            <Button size="icon" variant="ghost" onClick={onClose} data-testid="button-close-sidebar">
              <X className="w-4 h-4" />
            </Button>
          </div>

          <Link href="/create">
            <Button size="sm" className="w-full mb-3 gap-1.5" data-testid="sidebar-button-create">
              <Plus className="w-4 h-4" />
              Create New
            </Button>
          </Link>

          {navItems.map((item, i) => {
            if ("type" in item && item.type === "separator") {
              return (
                <div key={i} className="pt-3 pb-1 px-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {item.label}
                  </span>
                </div>
              );
            }

            const navItem = item as { href: string; label: string; icon: any };
            const isActive = location === navItem.href || (navItem.href !== "/" && location.startsWith(navItem.href));

            return (
              <Link key={navItem.href} href={navItem.href}>
                <Button
                  variant="ghost"
                  size="sm"
                  className={`w-full justify-start gap-2 ${isActive ? "bg-accent text-accent-foreground" : ""}`}
                  onClick={onClose}
                  data-testid={`sidebar-link-${navItem.label.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  <navItem.icon className="w-4 h-4" />
                  {navItem.label}
                  {navItem.label === "Credits" && balanceData && (
                    <span className="ml-auto text-xs text-muted-foreground">{balanceData.balance}</span>
                  )}
                </Button>
              </Link>
            );
          })}
        </div>
      </aside>
    </>
  );
}
