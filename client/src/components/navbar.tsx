import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/components/theme-provider";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sun, Moon, Plus, Menu, Compass, TrendingUp, LayoutDashboard, LogOut, User as UserIcon, Coins } from "lucide-react";

interface NavbarProps {
  onToggleSidebar?: () => void;
}

export function Navbar({ onToggleSidebar }: NavbarProps) {
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [location] = useLocation();

  const { data: balanceData } = useQuery<{ balance: number }>({
    queryKey: ["/api/credits/balance"],
    enabled: isAuthenticated,
  });

  const navLinks = [
    { href: "/", label: "Explore", icon: Compass },
    { href: "/explore?sort=trending", label: "Trending", icon: TrendingUp },
  ];

  const getInitials = () => {
    if (!user) return "?";
    const first = user.firstName?.[0] || "";
    const last = user.lastName?.[0] || "";
    return (first + last).toUpperCase() || user.email?.[0]?.toUpperCase() || "U";
  };

  const displayName = user
    ? [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || "User"
    : "";

  return (
    <nav className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4">
        <div className="flex items-center justify-between gap-4 h-14">
          <div className="flex items-center gap-6 flex-wrap">
            {isAuthenticated && (
              <Button
                size="icon"
                variant="ghost"
                className="lg:hidden"
                onClick={onToggleSidebar}
                data-testid="button-toggle-sidebar"
              >
                <Menu className="w-4 h-4" />
              </Button>
            )}

            <Link href="/" data-testid="link-home">
              <span className="text-lg font-bold tracking-tight cursor-pointer">Agora</span>
            </Link>

            {!isAuthenticated && (
              <div className="hidden md:flex items-center gap-1 flex-wrap">
                {navLinks.map((link) => (
                  <Link key={link.href} href={link.href}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={`gap-1.5 ${location === link.href ? "bg-accent" : ""}`}
                      data-testid={`link-${link.label.toLowerCase()}`}
                    >
                      <link.icon className="w-4 h-4" />
                      {link.label}
                    </Button>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              size="icon"
              variant="ghost"
              onClick={toggleTheme}
              data-testid="button-theme-toggle"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>

            {isAuthenticated ? (
              <>
                <Link href="/credits">
                  <Badge
                    variant="outline"
                    className="cursor-pointer gap-1 no-default-hover-elevate no-default-active-elevate"
                    data-testid="badge-nav-credits"
                  >
                    <Coins className="w-3 h-3" />
                    {balanceData?.balance ?? 0}
                  </Badge>
                </Link>

                <Link href="/create">
                  <Button size="sm" data-testid="button-create">
                    <Plus className="w-4 h-4 mr-1" />
                    <span className="hidden sm:inline">Create</span>
                  </Button>
                </Link>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" data-testid="button-user-menu">
                      <Avatar className="w-7 h-7">
                        <AvatarImage src={user?.profileImageUrl || undefined} alt={displayName} />
                        <AvatarFallback className="text-xs">{getInitials()}</AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <div className="px-2 py-1.5">
                      <p className="text-sm font-medium" data-testid="text-user-name">{displayName}</p>
                      {user?.email && (
                        <p className="text-xs text-muted-foreground" data-testid="text-user-email">{user.email}</p>
                      )}
                    </div>
                    <DropdownMenuSeparator />
                    <Link href={`/u/${user?.id}`}>
                      <DropdownMenuItem className="cursor-pointer" data-testid="link-profile">
                        <UserIcon className="w-4 h-4 mr-2" />
                        Profile
                      </DropdownMenuItem>
                    </Link>
                    <Link href="/dashboard">
                      <DropdownMenuItem className="cursor-pointer" data-testid="link-dashboard">
                        <LayoutDashboard className="w-4 h-4 mr-2" />
                        Dashboard
                      </DropdownMenuItem>
                    </Link>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="cursor-pointer"
                      onClick={() => logout()}
                      data-testid="button-logout"
                    >
                      <LogOut className="w-4 h-4 mr-2" />
                      Log out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Button size="sm" asChild data-testid="button-login">
                <a href="/api/login">Log in</a>
              </Button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
