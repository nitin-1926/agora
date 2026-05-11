import {
  BookOpen,
  Coins,
  Compass,
  FlaskConical,
  FolderOpen,
  History,
  KeyRound,
  LayoutDashboard,
  Wallet,
} from "lucide-react";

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