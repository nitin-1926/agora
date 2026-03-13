import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Star, Copy, Play, FileText, FilePlus2 } from "lucide-react";
import type { Prompt } from "@shared/schema";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";

interface DashboardStats {
  totalStars: number;
  totalCopies: number;
  totalRuns: number;
  promptCount: number;
  draftCount: number;
}

interface DashboardAnalytics {
  dailyStats: { date: string; stars: number; runs: number }[];
  topContent: { title: string; views: number }[];
  typeBreakdown: { type: string; count: number }[];
}

const PIE_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

function formatShortDate(dateStr: string) {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function truncateTitle(title: string, max = 25) {
  return title.length > max ? title.slice(0, max) + "…" : title;
}

export default function DashboardPage() {
  const { user, isAuthenticated } = useAuth();

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
    enabled: isAuthenticated,
  });

  const { data: analytics, isLoading: analyticsLoading } = useQuery<DashboardAnalytics>({
    queryKey: ["/api/dashboard/analytics"],
    enabled: isAuthenticated,
  });

  const { data: recentPrompts, isLoading: promptsLoading } = useQuery<Prompt[]>({
    queryKey: ["/api/dashboard/prompts"],
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-6 text-center">
        <h1 className="text-2xl font-bold" data-testid="text-login-required">Log in to access your dashboard</h1>
        <p className="text-muted-foreground mt-2 mb-6">You need to be logged in to view your dashboard.</p>
        <Button asChild data-testid="button-login-redirect">
          <a href="/api/login">Log in</a>
        </Button>
      </div>
    );
  }

  const statCards = [
    { label: "Total Stars", value: stats?.totalStars || 0, icon: Star },
    { label: "Total Copies", value: stats?.totalCopies || 0, icon: Copy },
    { label: "Total Runs", value: stats?.totalRuns || 0, icon: Play },
    { label: "Published", value: stats?.promptCount || 0, icon: FileText },
    { label: "Drafts", value: stats?.draftCount || 0, icon: FilePlus2 },
  ];

  const recent = recentPrompts?.slice(0, 5) || [];

  return (
    <div className="mx-auto max-w-6xl px-6 py-6">
      <h1 className="text-2xl font-bold mb-6" data-testid="text-page-title">Dashboard</h1>

      {statsLoading ? (
        <div className="flex flex-wrap gap-2 mb-6">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-10 w-32" />
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2 mb-6" data-testid="stat-bar">
          {statCards.map((stat) => (
            <div
              key={stat.label}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-border text-sm"
              data-testid={`badge-stat-${stat.label.toLowerCase().replace(/\s+/g, "-")}`}
            >
              <stat.icon className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-muted-foreground">{stat.label}</span>
              <span className="font-semibold">{stat.value.toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <Card className="p-4 lg:col-span-2" data-testid="chart-performance">
          <h2 className="text-base font-semibold mb-3">Performance over time</h2>
          {analyticsLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={analytics?.dailyStats || []} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="gradStars" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradRuns" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  interval="preserveStartEnd"
                  tickLine={false}
                  axisLine={{ stroke: "hsl(var(--border))" }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  tickLine={false}
                  axisLine={false}
                  width={35}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  labelFormatter={formatShortDate}
                  formatter={(value: number) => [value.toLocaleString(), undefined]}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Area type="monotone" dataKey="stars" stroke="hsl(var(--chart-1))" fill="url(#gradStars)" strokeWidth={2} name="Stars" />
                <Area type="monotone" dataKey="runs" stroke="hsl(var(--chart-2))" fill="url(#gradRuns)" strokeWidth={2} name="Runs" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card className="p-4" data-testid="chart-top-content">
          <h2 className="text-base font-semibold mb-3">Top content</h2>
          {analyticsLoading ? (
            <Skeleton className="h-52 w-full" />
          ) : analytics?.topContent && analytics.topContent.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={analytics.topContent.map((c) => ({ ...c, title: truncateTitle(c.title) }))}
                layout="vertical"
                margin={{ top: 0, right: 20, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  tickLine={false}
                  axisLine={{ stroke: "hsl(var(--border))" }}
                />
                <YAxis
                  type="category"
                  dataKey="title"
                  width={130}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                  formatter={(value: number) => [value.toLocaleString() + " views", ""]}
                />
                <Bar dataKey="views" fill="hsl(var(--chart-4))" radius={[0, 4, 4, 0]} barSize={18} name="Views" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-muted-foreground py-8 text-center" data-testid="text-no-top-content">No published content yet</p>
          )}
        </Card>

        <Card className="p-4" data-testid="chart-type-breakdown">
          <h2 className="text-base font-semibold mb-3">Content breakdown</h2>
          {analyticsLoading ? (
            <Skeleton className="h-52 w-full" />
          ) : analytics?.typeBreakdown && analytics.typeBreakdown.length > 0 ? (
            <div className="flex items-center justify-center">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={analytics.typeBreakdown}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    dataKey="count"
                    nameKey="type"
                    paddingAngle={3}
                    strokeWidth={0}
                  >
                    {analytics.typeBreakdown.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    formatter={(value: number, name: string) => [value.toLocaleString(), name]}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-8 text-center" data-testid="text-no-breakdown">No content yet</p>
          )}
        </Card>
      </div>

      <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
        <h2 className="text-lg font-semibold" data-testid="text-recent-title">Recent Content</h2>
        <Link href="/dashboard/prompts">
          <Button variant="ghost" size="sm" data-testid="link-view-all-prompts">
            View all
          </Button>
        </Link>
      </div>

      {promptsLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : recent.length > 0 ? (
        <div className="space-y-2">
          {recent.map((prompt) => (
            <Link key={prompt.id} href={`/p/${prompt.id}`}>
              <Card className="p-3 hover-elevate active-elevate-2 cursor-pointer" data-testid={`card-recent-${prompt.id}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-wrap">
                    <span className={`text-xs px-2 py-0.5 rounded-md ${
                      prompt.type === "persona"
                        ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
                        : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                    }`}>
                      {prompt.type === "persona" ? "Persona" : "Prompt"}
                    </span>
                    <span className="text-sm font-medium truncate" data-testid={`text-recent-title-${prompt.id}`}>{prompt.title}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground flex-shrink-0 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-md ${
                      prompt.status === "published"
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
                        : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300"
                    }`}>
                      {prompt.status}
                    </span>
                    <span className="flex items-center gap-1">
                      <Star className="w-3 h-3" /> {prompt.starCount}
                    </span>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground mb-4" data-testid="text-empty-state">You haven't created any prompts yet.</p>
          <Link href="/create">
            <Button data-testid="button-create-first">Create your first prompt</Button>
          </Link>
        </Card>
      )}
    </div>
  );
}
