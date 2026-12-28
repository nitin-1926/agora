import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Coins,
  Compass,
  FlaskConical,
  FolderOpen,
  History,
  KeyRound,
  LayoutDashboard,
  Plus,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const GROUPS = [
  {
    items: [
      { href: "/explore", label: "Explore", icon: Compass },
      { href: "/run", label: "Playground", icon: FlaskConical },
    ],
  },
  {
    label: "Your work",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/dashboard/prompts", label: "Prompts", icon: BookOpen },
      { href: "/dashboard/collections", label: "Collections", icon: FolderOpen },
    ],
  },
  {
    label: "Activity",
    items: [
      { href: "/run-history", label: "Run history", icon: History },
      { href: "/credits", label: "Credits", icon: Coins },
      { href: "/payouts", label: "Earnings", icon: Wallet },
      { href: "/keys", label: "API keys", icon: KeyRound },
    ],
  },
];

export function SidebarNav() {
  const pathname = usePathname();
  const current = pathname === "/" ? "/explore" : pathname;

  return (
    <nav aria-label="Workspace">
      <Button asChild className="w-full">
        <Link href="/create">
          <Plus />
          New prompt
        </Link>
      </Button>
      {GROUPS.map((group, i) => (
        <div key={i} className="mt-6 first-of-type:mt-4">
          {group.label && <p className="mb-2 px-2 text-xs text-muted-foreground">{group.label}</p>}
          <ul className="space-y-0.5">
            {group.items.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={current === href ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center gap-2.5 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                    current === href && "bg-accent font-medium text-foreground"
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
