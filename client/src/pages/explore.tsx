import { useState, useEffect, useCallback } from "react";
import { useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PromptCard } from "@/components/prompt-card";
import { useAuth } from "@/hooks/use-auth";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { Prompt, User } from "@shared/schema";

const TYPE_OPTIONS = [
  { value: "all", label: "All" },
  { value: "prompt", label: "Prompts" },
  { value: "persona", label: "Agent Personas" },
];

const SORT_OPTIONS = [
  { value: "trending", label: "Trending" },
  { value: "newest", label: "Newest" },
  { value: "most-starred", label: "Most Starred" },
  { value: "most-used", label: "Most Used" },
];

function useSearchParams() {
  const searchString = useSearch();
  return new URLSearchParams(searchString);
}

export default function ExplorePage() {
  const [, setLocation] = useLocation();
  const params = useSearchParams();

  const queryParam = params.get("q") || "";
  const typeParam = params.get("type") || "all";
  const sortParam = params.get("sort") || "trending";
  const tagParam = params.get("tag") || "";

  const [searchInput, setSearchInput] = useState(queryParam);
  const { user } = useAuth();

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
      return `/explore${qs ? `?${qs}` : ""}`;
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

  const handleTypeChange = (type: string) => {
    setLocation(buildUrl({ type }));
  };

  const handleSortChange = (sort: string) => {
    setLocation(buildUrl({ sort }));
  };

  const handleTagSelect = (tag: string) => {
    setLocation(buildUrl({ tag: tagParam === tag ? "" : tag }));
  };

  const searchUrl = `/api/search?q=${encodeURIComponent(queryParam)}&type=${typeParam}&sort=${sortParam}${tagParam ? `&tag=${encodeURIComponent(tagParam)}` : ""}&limit=40`;

  const { data: results, isLoading } = useQuery<Prompt[]>({
    queryKey: ["/api/search", queryParam, typeParam, sortParam, tagParam],
    queryFn: async () => {
      const res = await fetch(searchUrl, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to search");
      return res.json();
    },
  });

  const { data: allTags } = useQuery<string[]>({
    queryKey: ["/api/tags"],
  });

  const { data: starredIds } = useQuery<number[]>({
    queryKey: ["/api/stars"],
    enabled: !!user,
  });

  const { data: usersMap } = useQuery<Record<string, User>>({
    queryKey: ["/api/search", "users", queryParam, typeParam, sortParam, tagParam],
    enabled: !!results && results.length > 0,
    queryFn: async () => {
      if (!results || results.length === 0) return {};
      const uniqueUserIds = Array.from(new Set(results.map((p) => p.userId)));
      const map: Record<string, User> = {};
      await Promise.all(
        uniqueUserIds.map(async (id) => {
          try {
            const res = await fetch(`/api/users/${id}`, { credentials: "include" });
            if (res.ok) {
              map[id] = await res.json();
            }
          } catch {}
        }),
      );
      return map;
    },
  });

  const starredSet = new Set(starredIds || []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-1" data-testid="text-page-title">
          Explore
        </h1>
        <p className="text-sm text-muted-foreground">
          Search and discover prompts, agents & personas
        </p>
      </div>

      <form onSubmit={handleSearch} className="mb-6">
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

      <div className="flex flex-col gap-4 mb-6">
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
                className={`cursor-pointer text-xs ${tagParam === tag ? "" : ""}`}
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
          {isLoading
            ? "Searching..."
            : `${results?.length || 0} result${results?.length !== 1 ? "s" : ""} for "${queryParam}"`}
        </p>
      )}

      {isLoading && (
        <div className="space-y-3" data-testid="loading-skeleton">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="p-4">
              <div className="flex gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <Skeleton className="h-5 w-20" />
                    <Skeleton className="h-5 w-48" />
                  </div>
                  <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                    <Skeleton className="h-4 w-4 rounded-full" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                  <Skeleton className="h-4 w-full mb-1" />
                  <Skeleton className="h-4 w-3/4 mb-3" />
                  <div className="flex items-center gap-1 flex-wrap">
                    <Skeleton className="h-5 w-14" />
                    <Skeleton className="h-5 w-14" />
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {!isLoading && results && results.length > 0 && (
        <div className="space-y-3" data-testid="search-results">
          {results.map((prompt, index) => (
            <PromptCard
              key={prompt.id}
              prompt={prompt}
              rank={index + 1}
              author={usersMap?.[prompt.userId] || null}
              isStarred={starredSet.has(prompt.id)}
            />
          ))}
        </div>
      )}

      {!isLoading && results && results.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-center" data-testid="empty-state">
          <Search className="w-12 h-12 text-muted-foreground mb-4" />
          <h2 className="text-lg font-semibold mb-1">No results found</h2>
          <p className="text-sm text-muted-foreground max-w-sm">
            {queryParam
              ? `We couldn't find anything matching "${queryParam}". Try different keywords or adjust your filters.`
              : "Try searching for something or adjust your filters to discover prompts and personas."}
          </p>
          {(queryParam || tagParam || typeParam !== "all") && (
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => {
                setSearchInput("");
                setLocation("/explore");
              }}
              data-testid="button-clear-filters"
            >
              Clear all filters
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
