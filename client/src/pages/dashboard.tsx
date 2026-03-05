import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Star, Copy, Play, FileText, FilePlus2, LayoutDashboard, BookOpen, FolderOpen } from "lucide-react";
import type { Prompt } from "@shared/schema";

interface DashboardStats {
  totalStars: number;
  totalCopies: number;
  totalRuns: number;
  promptCount: number;
  draftCount: number;
}

function DashboardSidebar() {
  return (
    <nav className="flex flex-row lg:flex-col gap-1 flex-wrap">
      <Link href="/dashboard">
        <Button variant="ghost" size="sm" className="justify-start gap-2 w-full" data-testid="link-dashboard-overview">
          <LayoutDashboard className="w-4 h-4" />
          Overview
        </Button>
      </Link>
      <Link href="/dashboard/prompts">
        <Button variant="ghost" size="sm" className="justify-start gap-2 w-full" data-testid="link-dashboard-prompts">
          <BookOpen className="w-4 h-4" />
          My Content
        </Button>
      </Link>
      <Link href="/dashboard/collections">
        <Button variant="ghost" size="sm" className="justify-start gap-2 w-full" data-testid="link-dashboard-collections">
          <FolderOpen className="w-4 h-4" />
          Collections
        </Button>
      </Link>
    </nav>
  );
}

export { DashboardSidebar };

export default function DashboardPage() {
  const { user, isAuthenticated } = useAuth();

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
    enabled: isAuthenticated,
  });

  const { data: recentPrompts, isLoading: promptsLoading } = useQuery<Prompt[]>({
    queryKey: ["/api/dashboard/prompts"],
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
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
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-col lg:flex-row gap-8">
        <div className="lg:w-48 flex-shrink-0">
          <DashboardSidebar />
        </div>

        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold mb-6" data-testid="text-page-title">Dashboard</h1>

          {statsLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-8">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-8">
              {statCards.map((stat) => (
                <Card key={stat.label} className="p-4" data-testid={`card-stat-${stat.label.toLowerCase().replace(/\s+/g, "-")}`}>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <stat.icon className="w-4 h-4 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">{stat.label}</span>
                  </div>
                  <p className="text-2xl font-bold">{stat.value.toLocaleString()}</p>
                </Card>
              ))}
            </div>
          )}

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
      </div>
    </div>
  );
}
