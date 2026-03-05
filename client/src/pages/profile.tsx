import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { PromptCard } from "@/components/prompt-card";
import { Star, Copy, Play, Eye, Calendar } from "lucide-react";
import type { Prompt, User } from "@shared/schema";

interface UserWithStats extends User {
  totalStars: number;
  totalCopies: number;
  totalRuns: number;
  totalViews: number;
  promptCount: number;
}

export default function ProfilePage() {
  const params = useParams<{ id: string }>();
  const userId = params.id;

  const { data: user, isLoading: userLoading } = useQuery<UserWithStats>({
    queryKey: ["/api/users", userId],
  });

  const { data: userPrompts, isLoading: promptsLoading } = useQuery<Prompt[]>({
    queryKey: ["/api/users", userId, "prompts"],
  });

  if (userLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="flex items-start gap-6 mb-10">
          <Skeleton className="w-20 h-20 rounded-full flex-shrink-0" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-32" />
            <div className="flex gap-4 flex-wrap">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold" data-testid="text-not-found">User not found</h1>
        <p className="text-muted-foreground mt-2">This user doesn't exist or has been removed.</p>
      </div>
    );
  }

  const displayName = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || "Anonymous";
  const initials = ((user.firstName?.[0] || "") + (user.lastName?.[0] || "")).toUpperCase() || "A";
  const joinDate = user.createdAt ? new Date(user.createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : "";

  const stats = [
    { label: "Stars", value: user.totalStars || 0, icon: Star },
    { label: "Copies", value: user.totalCopies || 0, icon: Copy },
    { label: "Runs", value: user.totalRuns || 0, icon: Play },
    { label: "Views", value: user.totalViews || 0, icon: Eye },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="flex flex-col sm:flex-row items-start gap-6 mb-10">
        <Avatar className="w-20 h-20 flex-shrink-0">
          <AvatarImage src={user.profileImageUrl || undefined} alt={displayName} />
          <AvatarFallback className="text-2xl">{initials}</AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold" data-testid="text-profile-name">{displayName}</h1>
          {joinDate && (
            <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1.5 flex-wrap" data-testid="text-join-date">
              <Calendar className="w-3.5 h-3.5" />
              Joined {joinDate}
            </p>
          )}

          <div className="flex items-center gap-4 mt-4 flex-wrap">
            {stats.map((stat) => (
              <div key={stat.label} className="flex items-center gap-1.5 text-sm" data-testid={`text-stat-${stat.label.toLowerCase()}`}>
                <stat.icon className="w-4 h-4 text-muted-foreground" />
                <span className="font-semibold">{stat.value.toLocaleString()}</span>
                <span className="text-muted-foreground">{stat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center gap-3 mb-6 flex-wrap">
          <h2 className="text-lg font-semibold" data-testid="text-section-title">Published</h2>
          {userPrompts && (
            <Badge variant="secondary" className="no-default-hover-elevate no-default-active-elevate" data-testid="badge-prompt-count">
              {userPrompts.length}
            </Badge>
          )}
        </div>

        {promptsLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        ) : userPrompts && userPrompts.length > 0 ? (
          <div className="space-y-4">
            {userPrompts.map((prompt) => (
              <PromptCard key={prompt.id} prompt={prompt} author={user} />
            ))}
          </div>
        ) : (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground" data-testid="text-empty-state">No published prompts yet.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
