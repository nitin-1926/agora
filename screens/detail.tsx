"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, Copy, Download, GitFork, MoreHorizontal, Pencil, Play, Share2, Star } from "lucide-react";
import type { Prompt } from "@shared/schema";
import type { PromptCard, PromptDetail } from "@shared/types";
import { Comments } from "@/components/comments";
import { Lineage } from "@/components/lineage";
import { Markdown } from "@/components/markdown";
import { QualityBadge } from "@/components/quality";
import { SaveToCollection } from "@/components/save-to-collection";
import { Loaded, Page } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { WithVariables } from "@/components/variables";
import { useAuth } from "@/hooks/use-auth";
import { track, useCopyPrompt, useLoginGate, useStar } from "@/hooks/use-prompt-actions";
import { useToast } from "@/hooks/use-toast";
import { byline, displayName, formatCount, formatDate, profileHref, tagHref, typeLabel } from "@/lib/display";
import { apiRequest, refreshPrompts } from "@/lib/queryClient";
import { cn } from "@/lib/utils";

const LONG = 1800;
const SCORE_WAIT_MS = 90_000;

const awaitingScore = (prompt: PromptDetail | undefined) =>
  prompt?.status === "published" &&
  prompt.qualityScore === null &&
  Date.now() - new Date(prompt.updatedAt).getTime() < SCORE_WAIT_MS;

export default function DetailPage({ id }: { id: number }) {
  const query = useQuery<PromptDetail>({
    queryKey: [`/api/prompts/${id}`],
    refetchInterval: ({ state }) => (awaitingScore(state.data) ? 3000 : false),
  });
  const status = query.data?.status;

  useEffect(() => {
    if (status === "published") track(id, "view");
  }, [id, status]);

  return (
    <Page className="max-w-6xl">
      <Loaded query={query} skeleton={<Skeleton className="h-96 w-full" />}>
        {(prompt) => <Detail prompt={prompt} />}
      </Loaded>
    </Page>
  );
}

function Detail({ prompt }: { prompt: PromptDetail }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const gate = useLoginGate();
  const star = useStar(prompt);
  const { copied, copy } = useCopyPrompt(prompt.id);
  const isOwner = user?.id === prompt.userId;

  const fork = useMutation({
    mutationFn: () => apiRequest<Prompt>("POST", `/api/prompts/${prompt.id}/fork`),
    onSuccess: (copy) => {
      refreshPrompts();
      toast({ description: "This is your copy. Edit it, then publish." });
      router.push(`/create?edit=${copy.id}`);
    },
    onError: (err) => toast({ description: err.message, variant: "destructive" }),
  });

  function download() {
    const url = URL.createObjectURL(new Blob([prompt.content], { type: "text/markdown" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${prompt.slug}.md`;
    link.click();
    URL.revokeObjectURL(url);
    track(prompt.id, "download");
  }

  async function share() {
    const url = `${location.origin}/p/${prompt.id}`;
    try {
      if (navigator.share) await navigator.share({ title: prompt.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast({ description: "Link copied" });
      }
      track(prompt.id, "share");
    } catch (err) {
      if ((err as Error).name !== "AbortError") toast({ description: `Couldn't copy. The link is ${url}` });
    }
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <article className="min-w-0">
        {prompt.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- served and cached by our own route
          <img src={prompt.coverUrl} alt="" className="mb-6 aspect-[5/2] w-full rounded-lg border object-cover" />
        )}
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          {typeLabel(prompt.type)}
          <QualityBadge score={prompt.qualityScore} />
          {prompt.status === "draft" && <Badge tone="warn">Draft, only you can see this</Badge>}
        </div>
        <h1 className="mt-2 text-balance break-words text-3xl font-semibold tracking-tight">{prompt.title}</h1>
        {prompt.description && <p className="mt-3 max-w-2xl text-pretty text-muted-foreground">{prompt.description}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          {prompt.author && (
            <Link href={profileHref(prompt.author)} className="flex items-center gap-2 font-medium underline-offset-4 hover:underline">
              <UserAvatar user={prompt.author} className="size-6" />
              {byline(prompt.author)}
            </Link>
          )}
          <span className="text-muted-foreground">{formatDate(prompt.publishedAt ?? prompt.createdAt)}</span>
          {prompt.parent && (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <GitFork className="size-4 text-primary" aria-hidden />
              Forked from
              <Link href={`/p/${prompt.parent.id}`} className="text-foreground underline underline-offset-4">
                {byline(prompt.parent.author)}
              </Link>
            </span>
          )}
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Button asChild>
            <Link href={`/run?promptId=${prompt.id}`}>
              <Play />
              Run
            </Link>
          </Button>
          <Button variant="outline" onClick={copy}>
            {copied ? <Check className="text-good" /> : <Copy />}
            {copied ? "Copied" : "Copy"}
          </Button>
          {isOwner ? (
            <Button asChild variant="outline">
              <Link href={`/create?edit=${prompt.id}`}>
                <Pencil />
                Edit
              </Link>
            </Button>
          ) : (
            <Button variant="outline" onClick={() => gate(() => fork.mutate())} disabled={fork.isPending}>
              <GitFork />
              {fork.isPending ? "Forking…" : "Fork"}
            </Button>
          )}
          <Button variant="outline" onClick={star.toggle} disabled={star.pending} aria-pressed={star.starred}>
            <Star className={star.starred ? "fill-primary text-primary" : undefined} />
            {star.starred ? "Starred" : "Star"}
            <span className="tabular-nums text-muted-foreground">{formatCount(star.count)}</span>
          </Button>
          <SaveToCollection promptId={prompt.id} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" aria-label="More actions">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={download}>
                <Download />
                Download as Markdown
              </DropdownMenuItem>
              {prompt.status === "published" && (
                <>
                  <DropdownMenuItem onSelect={share}>
                    <Share2 />
                    Share link
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a
                      href={`https://x.com/intent/post?text=${encodeURIComponent(prompt.title)}`}
                      onClick={(e) => {
                        const url = new URL(e.currentTarget.href);
                        url.searchParams.set("url", `${location.origin}/p/${prompt.id}`);
                        e.currentTarget.href = url.href;
                        track(prompt.id, "share");
                      }}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span aria-hidden className="w-4 text-center text-sm font-semibold">X</span>
                      Post on X
                    </a>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <PromptBody content={prompt.content} />

        {prompt.tags.length > 0 && (
          <ul aria-label="Tags" className="mt-4 flex flex-wrap gap-1.5">
            {prompt.tags.map((tag) => (
              <li key={tag}>
                <Link href={tagHref(tag)} className="block rounded border px-2 py-1 text-xs text-muted-foreground hover:border-foreground/40 hover:text-foreground">
                  {tag}
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-12">
          <Comments promptId={prompt.id} ownerId={prompt.userId} />
        </div>
      </article>

      <aside className="space-y-8 lg:sticky lg:top-20 lg:self-start">
        <QualityReview prompt={prompt} />
        <LineagePanel prompt={prompt} />
        <section>
          <h2 className="mb-2 text-sm font-medium">Activity</h2>
          <dl className="space-y-1.5 text-sm">
            {(
              [
                ["Runs", prompt.runCount],
                ["Copies", prompt.copyCount],
                ["Views", prompt.viewCount],
                ["Downloads", prompt.downloadCount],
                ["Shares", prompt.shareCount],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="tabular-nums">{formatCount(value)}</dd>
              </div>
            ))}
          </dl>
        </section>
        {prompt.author && <MoreByAuthor prompt={prompt} />}
      </aside>
    </div>
  );
}

function PromptBody({ content }: { content: string }) {
  const [source, setSource] = useState(false);
  const [open, setOpen] = useState(content.length <= LONG);

  return (
    <section className="mt-6 overflow-hidden rounded-lg border bg-card" aria-label="Prompt text">
      <div className="flex justify-end gap-1 border-b px-2 py-1.5">
        {[false, true].map((value) => (
          <Button
            key={String(value)}
            variant="ghost"
            size="sm"
            aria-pressed={source === value}
            className={cn("text-muted-foreground", source === value && "bg-accent text-foreground")}
            onClick={() => setSource(value)}
          >
            {value ? "Source" : "Formatted"}
          </Button>
        ))}
      </div>
      <div className={cn("p-5", !open && "max-h-[30rem] overflow-hidden [mask-image:linear-gradient(#000_80%,transparent)]")}>
        {source ? (
          <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-relaxed">
            <WithVariables text={content} />
          </pre>
        ) : (
          <Markdown>{content}</Markdown>
        )}
      </div>
      {content.length > LONG && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="h-10 w-full border-t text-sm font-medium hover:bg-accent focus-visible:ring-inset focus-visible:ring-offset-0"
        >
          {open ? "Show less" : "Show all"}
        </button>
      )}
    </section>
  );
}

function QualityReview({ prompt }: { prompt: PromptDetail }) {
  if (prompt.qualityScore === null) {
    return awaitingScore(prompt) ? (
      <section role="status">
        <h2 className="text-sm font-medium">Quality review</h2>
        <p className="mt-1 text-sm text-muted-foreground">Reading this prompt. The score shows up here in a few seconds.</p>
      </section>
    ) : null;
  }
  return (
    <section>
      <h2 className="text-sm font-medium">Quality review</h2>
      <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">
        {Math.round(prompt.qualityScore)}
        <span className="text-base font-normal text-muted-foreground"> / 100</span>
      </p>
      {prompt.qualityScoreRationale && (
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{prompt.qualityScoreRationale}</p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">Scored by an AI model when it was published</p>
    </section>
  );
}

function LineagePanel({ prompt }: { prompt: PromptDetail }) {
  if (!prompt.parent && !prompt.origin && prompt.forks.length === 0) return null;
  const self = { id: prompt.id, title: prompt.title, author: prompt.author, current: true, forks: prompt.forks };
  const shown = prompt.forks.length;
  return (
    <section>
      <h2 className="text-sm font-medium">Lineage</h2>
      <Lineage item={prompt.parent ? { ...prompt.parent, forks: [self] } : self} />
      {prompt.origin && (
        <p className="text-xs text-muted-foreground">
          First written by{" "}
          <Link href={profileHref(prompt.origin)} className="text-foreground underline underline-offset-4">
            {byline(prompt.origin)}
          </Link>
        </p>
      )}
      {prompt.forkCount > shown && <p className="text-xs text-muted-foreground">Showing {shown} of {formatCount(prompt.forkCount)} forks</p>}
    </section>
  );
}

function MoreByAuthor({ prompt }: { prompt: PromptDetail }) {
  const { data } = useQuery<PromptCard[]>({ queryKey: [`/api/users/${prompt.userId}/prompts`] });
  const others = data?.filter((p) => p.id !== prompt.id).slice(0, 4) ?? [];
  if (others.length === 0) return null;
  return (
    <section>
      <h2 className="mb-1 text-sm font-medium">More by {displayName(prompt.author)}</h2>
      <ul>
        {others.map((other) => (
          <li key={other.id}>
            <Link href={`/p/${other.id}`} className="block py-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              {other.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
