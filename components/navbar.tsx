"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { Coins, LayoutDashboard, LogOut, Menu, Moon, Plus, Sun, User as UserIcon } from "lucide-react";
import { Logo } from "@/components/logo";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logout, useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { displayName, formatCount, profileHref } from "@/lib/display";
import { loginHref } from "@/lib/navigation";

const AUTH_PAGES = ["/login", "/register", "/verify-email", "/reset-password"];

export function Navbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { user } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { toast } = useToast();
  const pathname = usePathname();
  const { data: credits } = useQuery<{ balance: number }>({
    queryKey: ["/api/credits/balance"],
    enabled: !!user,
  });

  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="flex h-14 items-center gap-2 px-4 sm:px-6">
        {user && (
          <Button size="icon" variant="ghost" className="-ml-2 lg:hidden" onClick={onOpenMenu} aria-label="Open menu">
            <Menu />
          </Button>
        )}
        <Link href="/" className="flex items-center gap-2 rounded-md font-semibold">
          <Logo className="size-5 text-primary" />
          Agora
        </Link>
        {!user && (
          <Button asChild variant="ghost" size="sm" className="ml-2">
            <Link href="/explore" aria-current={pathname === "/explore" ? "page" : undefined}>
              Explore
            </Link>
          </Button>
        )}

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Button
            size="icon"
            variant="ghost"
            aria-label="Switch between light and dark"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            <Sun className="hidden dark:block" />
            <Moon className="dark:hidden" />
          </Button>

          {user ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/credits" aria-label={credits ? `${credits.balance} credits` : "Credits"}>
                  <Coins />
                  <span className="tabular-nums">{credits ? formatCount(credits.balance) : "–"}</span>
                </Link>
              </Button>
              <Button asChild size="sm" className="hidden sm:inline-flex lg:hidden">
                <Link href="/create">
                  <Plus />
                  New prompt
                </Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Account menu">
                    <UserAvatar user={user} className="size-7" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-2 py-1.5">
                    <p className="truncate text-sm font-medium">{displayName(user)}</p>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href={profileHref(user)}>
                      <UserIcon />
                      Profile
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard">
                      <LayoutDashboard />
                      Dashboard
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => logout().catch((err) => toast({ description: err.message, variant: "destructive" }))}
                  >
                    <LogOut />
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href={AUTH_PAGES.includes(pathname) ? "/login" : loginHref(pathname)}>Log in</Link>
              </Button>
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link href="/register">Create account</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
