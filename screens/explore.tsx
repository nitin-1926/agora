"use client";

import Form from "next/form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Search, Star, X } from "lucide-react";
import type { PromptCard, TopCreator } from "@shared/types";
import { PromptGrid, PromptGridSkeleton } from "@/components/prompt-card";
import { EmptyState, Loaded, Page } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { UserAvatar } from "@/components/user-avatar";
import { PROMPT_TYPES, byline, displayName, formatCount, profileHref } from "@/lib/display";
import { PAGE_SIZE, SORTS, exploreHref, type Filters } from "@/lib/filters";
import { apiRequest, keyToUrl } from "@/lib/queryClient";
import { cn } from "@/lib/utils";

const TAGS_SHOWN = 14;

export default function ExploreScreen({ filters }: { filters: Filters }) {
  const router = useRouter();
  const tags = useQuery<{ tag: string; count: number }[]>({ queryKey: ["/api/tags"] });
  const creators = useQuery<TopCreator[]>({ queryKey: ["/api/creators/top"] });
  const feed = useInfiniteQuery({
    queryKey: ["/api/feed/pages", filters],
    queryFn: ({ pageParam }) =>
      apiRequest<PromptCard[]>("GET", keyToUrl(["/api/feed", { ...filters, limit: PAGE_SIZE, offset: pageParam }])),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.length === PAGE_SIZE ? pages.length * PAGE_SIZE : undefined),
  });
  const filtered = Object.values(filters).some(Boolean);
  const topTags = tags.data?.slice(0, TAGS_SHOWN) ?? [];
  const shownTags =
    filters.tag && !topTags.some((t) => t.tag === filters.tag) ? [{ tag: filters.tag, count: 0 }, ...topTags] : topTags;

  return (
    <Page>
      <h1 className="text-2xl font-semibold tracking-tight">Explore the library</h1>

      <Form action="/explore" className="mt-6 flex gap-2" role="search">
        <div className="relative flex-1">
          <Search aria-hidden className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            key={filters.q ?? ""}
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="Search titles, text and tags"
            aria-label="Search the library"
            maxLength={200}
            className="h-10 pl-9"
          />
        </div>
        {(["type", "sort", "tag"] as const).map(
          (name) => filters[name] && <input key={name} type="hidden" name={name} value={filters[name]} />
        )}
        <Button type="submit" className="h-10">
          Search
        </Button>
      </Form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Type" className="flex flex-wrap gap-1">
          {[undefined, ...Object.keys(PROMPT_TYPES)].map((type) => (
            <Link
              key={type ?? "all"}
              href={exploreHref({ ...filters, type })}
              aria-current={filters.type === type ? "true" : undefined}
              className={cn(
                "flex h-9 items-center rounded-md px-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground",
                filters.type === type && "bg-accent font-medium text-foreground"
              )}
            >
              {type ? PROMPT_TYPES[type as keyof typeof PROMPT_TYPES].plural : "All"}
            </Link>
          ))}
        </nav>
        <Select
          aria-label="Sort by"
          className="w-auto"
          value={filters.sort ?? "trending"}
          onChange={(e) =>
            router.push(exploreHref({ ...filters, sort: e.target.value === "trending" ? undefined : e.target.value }))
          }
        >
          {Object.entries(SORTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>

      {shownTags.length > 0 && (
        <nav aria-label="Tags" className="mt-3 flex flex-wrap gap-1.5">
          {shownTags.map(({ tag, count }) => {
            const active = filters.tag === tag;
            return (
              <Link
                key={tag}
                href={exploreHref({ ...filters, tag: active ? undefined : tag })}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "flex h-7 items-center gap-1.5 rounded border px-2 text-xs text-muted-foreground hover:border-foreground/40 hover:text-foreground",
                  active && "border-primary font-medium text-primary hover:text-primary"
                )}
              >
                {tag}
                {active ? <X className="size-3" aria-label="Remove" /> : <span className="tabular-nums opacity-80">{count}</span>}
              </Link>
            );
          })}
        </nav>
      )}

      <div className="mt-6 flex items-start gap-8">
        <div className="min-w-0 flex-1">
          <Loaded query={feed} skeleton={<PromptGridSkeleton />}>
            {({ pages }) => {
              const prompts = [...new Map(pages.flat().map((p) => [p.id, p])).values()];
              if (prompts.length === 0) {
                return filtered ? (
                  <EmptyState
                    title={filters.q ? `Nothing matches "${filters.q}"` : "Nothing here with these filters"}
                    action={
                      <Button asChild variant="outline">
                        <Link href="/explore">Clear search and filters</Link>
                      </Button>
                    }
                  >
                    Try fewer words, or look through everything.
                  </EmptyState>
                ) : (
                  <EmptyState
                    title="The library is empty"
                    action={
                      <Button asChild>
                        <Link href="/create">Publish the first prompt</Link>
                      </Button>
                    }
                  />
                );
              }
              return (
                <>
                  <h2 className="sr-only">Results</h2>
                  <PromptGrid prompts={prompts} />
                  {feed.hasNextPage && (
                    <div className="mt-8 text-center">
                      <Button variant="outline" onClick={() => feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>
                        {feed.isFetchingNextPage ? "Loading…" : feed.isFetchNextPageError ? "Try loading more again" : "Load more"}
                      </Button>
                    </div>
                  )}
                </>
              );
            }}
          </Loaded>
        </div>

        {!!creators.data?.length && (
          <aside className="sticky top-20 hidden w-56 shrink-0 2xl:block" aria-labelledby="top-creators">
            <h2 id="top-creators" className="mb-2 text-sm font-medium">
              Most starred creators
            </h2>
            <ul className="-mx-2">
              {creators.data.map((creator) => (
                <li key={creator.id}>
                  <Link href={profileHref(creator)} className="flex items-center gap-3 rounded-md p-2 hover:bg-accent">
                    <UserAvatar user={creator} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{displayName(creator)}</span>
                      <span className="block truncate text-xs text-muted-foreground">{byline(creator)}</span>
                    </span>
                    <span className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
                      <Star className="size-3" aria-label="Stars" />
                      {formatCount(creator.totalStars)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </Page>
  );
}
