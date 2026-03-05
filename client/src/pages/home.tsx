import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { PromptCard } from "@/components/prompt-card";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Search, Sparkles, ArrowRight, Star, TrendingUp, Users } from "lucide-react";
import type { Prompt, User } from "@shared/schema";

type FeedItem = Prompt & { author?: User };

const periods = [
  { value: "today", label: "Today" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "all", label: "All Time" },
] as const;

function PromptCardSkeleton() {
  return (
    <Card className="p-4">
      <div className="flex gap-3">
        <Skeleton className="w-8 h-6 flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-5 w-40" />
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <Skeleton className="w-4 h-4 rounded-full" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-8 w-full" />
          <div className="flex items-center gap-1 flex-wrap">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-12" />
          </div>
        </div>
      </div>
    </Card>
  );
}

function SidebarSkeleton() {
  return (
    <div className="space-y-6">
      <Card className="p-4">
        <Skeleton className="h-5 w-28 mb-3" />
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-6 w-16" />
          ))}
        </div>
      </Card>
      <Card className="p-4">
        <Skeleton className="h-5 w-24 mb-3" />
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-2">
              <Skeleton className="w-8 h-8 rounded-full" />
              <div className="space-y-1">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function HomePage() {
  const [period, setPeriod] = useState<string>("all");
  const [, navigate] = useLocation();
  const [searchValue, setSearchValue] = useState("");
  const { isAuthenticated } = useAuth();

  const { data: feedItems, isLoading: feedLoading } = useQuery<FeedItem[]>({
    queryKey: [`/api/feed?period=${period}&limit=30&offset=0`],
  });

  const { data: trendingTags, isLoading: tagsLoading } = useQuery<{ tag: string; count: number }[]>({
    queryKey: ["/api/tags/trending"],
  });

  const { data: topCreators, isLoading: creatorsLoading } = useQuery<(User & { totalStars: number })[]>({
    queryKey: ["/api/creators/top"],
  });

  const { data: starredIds } = useQuery<number[]>({
    queryKey: ["/api/stars"],
    enabled: isAuthenticated,
  });

  const starredSet = new Set(starredIds || []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchValue.trim()) {
      navigate(`/explore?q=${encodeURIComponent(searchValue.trim())}`);
    }
  };

  return (
    <div>
      {!isAuthenticated && (
        <section className="border-b">
          <div className="mx-auto max-w-7xl px-4 py-16 md:py-24">
            <div className="max-w-2xl mx-auto text-center space-y-6">
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <Badge variant="secondary" className="no-default-hover-elevate no-default-active-elevate">
                  <Sparkles className="w-3 h-3 mr-1" />
                  Open Source
                </Badge>
              </div>
              <h1
                className="text-4xl md:text-5xl font-bold tracking-tight"
                data-testid="text-hero-title"
              >
                The open repository for prompts, agents & personas
              </h1>
              <p
                className="text-lg text-muted-foreground max-w-lg mx-auto"
                data-testid="text-hero-subtitle"
              >
                Discover, share, and remix the best AI prompts and agent personas. Built by the community, for the community.
              </p>
              <form
                onSubmit={handleSearch}
                className="flex items-center max-w-md mx-auto gap-2"
                data-testid="form-search"
              >
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Search prompts, personas, tags..."
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                    className="pl-9"
                    data-testid="input-search"
                  />
                </div>
                <Button type="submit" data-testid="button-search">
                  Search
                </Button>
              </form>
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <Button asChild data-testid="button-hero-login">
                  <a href="/api/login">
                    Get Started
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </a>
                </Button>
                <Link href="/explore">
                  <Button variant="outline" data-testid="link-hero-explore">
                    Explore All
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <TrendingUp className="w-5 h-5 text-muted-foreground" />
                <h2 className="text-xl font-semibold" data-testid="text-feed-title">
                  Top Ranked
                </h2>
              </div>
              <Tabs value={period} onValueChange={setPeriod}>
                <TabsList data-testid="tabs-period">
                  {periods.map((p) => (
                    <TabsTrigger
                      key={p.value}
                      value={p.value}
                      data-testid={`tab-${p.value}`}
                    >
                      {p.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>

            {feedLoading ? (
              <div className="space-y-4" data-testid="feed-loading">
                {Array.from({ length: 6 }).map((_, i) => (
                  <PromptCardSkeleton key={i} />
                ))}
              </div>
            ) : feedItems && feedItems.length > 0 ? (
              <div className="space-y-4" data-testid="feed-list">
                {feedItems.map((item, index) => (
                  <PromptCard
                    key={item.id}
                    prompt={item}
                    rank={index + 1}
                    author={item.author}
                    isStarred={starredSet.has(item.id)}
                  />
                ))}
              </div>
            ) : (
              <Card className="p-12 text-center" data-testid="feed-empty">
                <div className="space-y-3">
                  <Sparkles className="w-10 h-10 mx-auto text-muted-foreground" />
                  <h3 className="text-lg font-medium">No prompts yet</h3>
                  <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                    Be the first to publish a prompt or persona. The community is waiting for your creativity.
                  </p>
                  {isAuthenticated ? (
                    <Link href="/create">
                      <Button className="mt-2" data-testid="button-empty-create">
                        Create Your First Prompt
                      </Button>
                    </Link>
                  ) : (
                    <Button asChild className="mt-2" data-testid="button-empty-login">
                      <a href="/api/login">Log in to Create</a>
                    </Button>
                  )}
                </div>
              </Card>
            )}
          </div>

          <aside className="hidden lg:block w-72 flex-shrink-0 space-y-6">
            {tagsLoading ? (
              <SidebarSkeleton />
            ) : (
              <>
                {trendingTags && trendingTags.length > 0 && (
                  <Card className="p-4" data-testid="sidebar-trending-tags">
                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                      <TrendingUp className="w-4 h-4 text-muted-foreground" />
                      <h3 className="text-sm font-semibold">Trending Tags</h3>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {trendingTags.map((t) => (
                        <Link key={t.tag} href={`/explore?tag=${encodeURIComponent(t.tag)}`}>
                          <Badge
                            variant="secondary"
                            className="cursor-pointer text-xs"
                            data-testid={`badge-trending-tag-${t.tag}`}
                          >
                            {t.tag}
                            <span className="ml-1 text-muted-foreground">{t.count}</span>
                          </Badge>
                        </Link>
                      ))}
                    </div>
                  </Card>
                )}

                {!creatorsLoading && topCreators && topCreators.length > 0 && (
                  <Card className="p-4" data-testid="sidebar-top-creators">
                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                      <Users className="w-4 h-4 text-muted-foreground" />
                      <h3 className="text-sm font-semibold">Top Creators</h3>
                    </div>
                    <div className="space-y-3">
                      {topCreators.map((creator) => {
                        const name = [creator.firstName, creator.lastName].filter(Boolean).join(" ") || creator.email || "Anonymous";
                        const initials = ((creator.firstName?.[0] || "") + (creator.lastName?.[0] || "")).toUpperCase() || "A";
                        return (
                          <Link key={creator.id} href={`/u/${creator.id}`}>
                            <div
                              className="flex items-center gap-2 hover-elevate rounded-md p-1.5 cursor-pointer"
                              data-testid={`link-creator-${creator.id}`}
                            >
                              <Avatar className="w-8 h-8">
                                <AvatarImage src={creator.profileImageUrl || undefined} alt={name} />
                                <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                              </Avatar>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium truncate">{name}</p>
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Star className="w-3 h-3" />
                                  <span>{creator.totalStars}</span>
                                </div>
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </Card>
                )}

                <Card className="p-4" data-testid="sidebar-featured">
                  <div className="flex items-center gap-2 mb-3 flex-wrap">
                    <Sparkles className="w-4 h-4 text-muted-foreground" />
                    <h3 className="text-sm font-semibold">About Agora</h3>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                    Agora is an open, community-driven repository for AI prompts and agent personas. Discover, publish, and remix content with a vibrant community of prompt engineers.
                  </p>
                  {!isAuthenticated && (
                    <Button size="sm" asChild className="w-full" data-testid="button-sidebar-login">
                      <a href="/api/login">Join the Community</a>
                    </Button>
                  )}
                </Card>
              </>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
