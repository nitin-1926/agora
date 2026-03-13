import { useState, useEffect, useCallback } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { PromptCard } from "@/components/prompt-card";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Search, Sparkles, ArrowRight, Star, TrendingUp, Users, SlidersHorizontal, X } from "lucide-react";
import type { Prompt, User } from "@shared/schema";

type FeedItem = Prompt & { author?: User };

const TYPE_OPTIONS = [
  { value: "all", label: "All" },
  { value: "prompt", label: "Prompts" },
  { value: "persona", label: "Agent Personas" },
  { value: "rules", label: "Rules" },
];

const SORT_OPTIONS = [
  { value: "trending", label: "Trending" },
  { value: "newest", label: "Newest" },
  { value: "most-starred", label: "Most Starred" },
  { value: "most-used", label: "Most Used" },
];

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

function useSearchParams() {
  const searchString = useSearch();
  return new URLSearchParams(searchString);
}

export default function HomePage() {
  const [, setLocation] = useLocation();
  const params = useSearchParams();

  const queryParam = params.get("q") || "";
  const typeParam = params.get("type") || "all";
  const sortParam = params.get("sort") || "trending";
  const tagParam = params.get("tag") || "";

  const [searchInput, setSearchInput] = useState(queryParam);
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    setSearchInput(queryParam);
  }, [queryParam]);

  const buildUrl = useCallback(
    (overrides: Record<string, string>) => {
      const next = new URLSearchParams();
      const merged = {
        q: queryParam,
        type: typeParam,
        sort: sortParam,
        tag: tagParam,
        ...overrides,
      };
      Object.entries(merged).forEach(([k, v]) => {
        if (v && v !== "" && !(k === "type" && v === "all") && !(k === "sort" && v === "trending")) {
          next.set(k, v);
        }
      });
      const qs = next.toString();
      return `/${qs ? `?${qs}` : ""}`;
    },
    [queryParam, typeParam, sortParam, tagParam],
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setLocation(buildUrl({ q: searchInput }));
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setLocation(buildUrl({ q: "" }));
  };

  const handleTypeChange = (type: string) => setLocation(buildUrl({ type }));
  const handleSortChange = (sort: string) => setLocation(buildUrl({ sort }));
  const handleTagSelect = (tag: string) => setLocation(buildUrl({ tag: tagParam === tag ? "" : tag }));

  const isSearchMode = !!(queryParam || typeParam !== "all" || sortParam !== "trending" || tagParam);

  const feedUrl = `/api/feed?period=all&limit=30&offset=0`;
  const searchUrl = `/api/search?q=${encodeURIComponent(queryParam)}&type=${typeParam}&sort=${sortParam}${tagParam ? `&tag=${encodeURIComponent(tagParam)}` : ""}&limit=40`;

  const { data: feedItems, isLoading: feedLoading } = useQuery<FeedItem[]>({
    queryKey: [`/api/feed?period=all&limit=30&offset=0`],
    enabled: !isSearchMode,
  });

  const { data: searchResults, isLoading: searchLoading } = useQuery<Prompt[]>({
    queryKey: ["/api/search", queryParam, typeParam, sortParam, tagParam],
    enabled: isSearchMode,
    queryFn: async () => {
      const res = await fetch(searchUrl, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to search");
      return res.json();
    },
  });

  const { data: searchUsersMap } = useQuery<Record<string, User>>({
    queryKey: ["/api/search", "users", queryParam, typeParam, sortParam, tagParam],
    enabled: isSearchMode && !!searchResults && searchResults.length > 0,
    queryFn: async () => {
      if (!searchResults || searchResults.length === 0) return {};
      const uniqueUserIds = Array.from(new Set(searchResults.map((p) => p.userId)));
      const map: Record<string, User> = {};
      await Promise.all(
        uniqueUserIds.map(async (id) => {
          try {
            const res = await fetch(`/api/users/${id}`, { credentials: "include" });
            if (res.ok) map[id] = await res.json();
          } catch {}
        }),
      );
      return map;
    },
  });

  const { data: trendingTags, isLoading: tagsLoading } = useQuery<{ tag: string; count: number }[]>({
    queryKey: ["/api/tags/trending"],
  });

  const { data: allTags } = useQuery<string[]>({
    queryKey: ["/api/tags"],
  });

  const { data: topCreators, isLoading: creatorsLoading } = useQuery<(User & { totalStars: number })[]>({
    queryKey: ["/api/creators/top"],
  });

  const { data: starredIds } = useQuery<number[]>({
    queryKey: ["/api/stars"],
    enabled: isAuthenticated,
  });

  const starredSet = new Set(starredIds || []);
  const isLoading = isSearchMode ? searchLoading : feedLoading;
  const displayItems = isSearchMode ? (searchResults || []) : (feedItems || []);

  return (
    <div>
      {!isAuthenticated && (
        <section className="border-b">
          <div className="mx-auto max-w-7xl px-6 py-12">
            <div className="max-w-2xl mx-auto text-center space-y-5">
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
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <Button asChild data-testid="button-hero-login">
                  <a href="/api/login">
                    Get Started
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </section>
      )}

      <div className="mx-auto max-w-7xl px-6 py-6">
        <div className="flex flex-col lg:flex-row gap-8">
          <div className="flex-1 min-w-0">
            <form onSubmit={handleSearch} className="mb-4">
              <div className="relative flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Search prompts, personas, tags..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="pl-9 pr-8"
                    data-testid="input-search"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                      data-testid="button-clear-search"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <Button type="submit" data-testid="button-search">
                  Search
                </Button>
              </div>
            </form>

            <div className="flex flex-col gap-3 mb-5">
              <div className="flex items-center gap-2 flex-wrap">
                <SlidersHorizontal className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <div className="flex items-center gap-1.5 flex-wrap">
                  {TYPE_OPTIONS.map((opt) => (
                    <Button
                      key={opt.value}
                      variant={typeParam === opt.value ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleTypeChange(opt.value)}
                      className={`toggle-elevate ${typeParam === opt.value ? "toggle-elevated" : ""}`}
                      data-testid={`button-type-${opt.value}`}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
                <div className="w-px h-5 bg-border mx-1 flex-shrink-0" />
                <div className="flex items-center gap-1.5 flex-wrap">
                  {SORT_OPTIONS.map((opt) => (
                    <Button
                      key={opt.value}
                      variant={sortParam === opt.value ? "default" : "outline"}
                      size="sm"
                      onClick={() => handleSortChange(opt.value)}
                      className={`toggle-elevate ${sortParam === opt.value ? "toggle-elevated" : ""}`}
                      data-testid={`button-sort-${opt.value}`}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>

              {allTags && allTags.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {allTags.slice(0, 20).map((tag) => (
                    <Badge
                      key={tag}
                      variant={tagParam === tag ? "default" : "secondary"}
                      className="cursor-pointer text-xs"
                      onClick={() => handleTagSelect(tag)}
                      data-testid={`badge-tag-filter-${tag}`}
                    >
                      {tag}
                      {tagParam === tag && <X className="w-3 h-3 ml-1" />}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {queryParam && (
              <p className="text-sm text-muted-foreground mb-4" data-testid="text-search-summary">
                {searchLoading
                  ? "Searching..."
                  : `${searchResults?.length || 0} result${searchResults?.length !== 1 ? "s" : ""} for "${queryParam}"`}
              </p>
            )}

            {isLoading ? (
              <div className="space-y-4" data-testid="feed-loading">
                {Array.from({ length: 6 }).map((_, i) => (
                  <PromptCardSkeleton key={i} />
                ))}
              </div>
            ) : displayItems.length > 0 ? (
              <div className="space-y-4" data-testid="feed-list">
                {displayItems.map((item, index) => {
                  const author = isSearchMode
                    ? (searchUsersMap?.[item.userId] || null)
                    : ((item as FeedItem).author || null);
                  return (
                    <PromptCard
                      key={item.id}
                      prompt={item}
                      rank={index + 1}
                      author={author}
                      isStarred={starredSet.has(item.id)}
                    />
                  );
                })}
              </div>
            ) : (
              <Card className="p-12 text-center" data-testid="feed-empty">
                <div className="space-y-3">
                  <Search className="w-10 h-10 mx-auto text-muted-foreground" />
                  <h3 className="text-lg font-medium">
                    {isSearchMode ? "No results found" : "No prompts yet"}
                  </h3>
                  <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                    {isSearchMode
                      ? queryParam
                        ? `We couldn't find anything matching "${queryParam}". Try different keywords or adjust your filters.`
                        : "Try adjusting your filters."
                      : "Be the first to publish a prompt or persona."}
                  </p>
                  {isSearchMode ? (
                    <Button
                      variant="outline"
                      className="mt-2"
                      onClick={() => { setSearchInput(""); setLocation("/"); }}
                      data-testid="button-clear-filters"
                    >
                      Clear all filters
                    </Button>
                  ) : isAuthenticated ? (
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

          <aside className="hidden lg:block w-72 flex-shrink-0 space-y-6 sticky top-6 self-start max-h-[calc(100vh-8rem)] overflow-y-auto">
            {tagsLoading ? (
              <div className="space-y-6">
                <Card className="p-4">
                  <Skeleton className="h-5 w-28 mb-3" />
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <Skeleton key={i} className="h-6 w-16" />
                    ))}
                  </div>
                </Card>
              </div>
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
                        <Badge
                          key={t.tag}
                          variant={tagParam === t.tag ? "default" : "secondary"}
                          className="cursor-pointer text-xs"
                          onClick={() => handleTagSelect(t.tag)}
                          data-testid={`badge-trending-tag-${t.tag}`}
                        >
                          {t.tag}
                          <span className="ml-1 text-muted-foreground">{t.count}</span>
                        </Badge>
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

                <Card className="p-4" data-testid="sidebar-about">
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
