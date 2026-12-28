"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import type { PromptCard, TopCreator } from "@shared/types";
import { LineageBranches, type LineageItem } from "@/components/lineage";
import { PromptGrid, PromptGridSkeleton } from "@/components/prompt-card";
import { PromptCover } from "@/components/prompt-cover";
import { QualityBadge } from "@/components/quality";
import { Loaded } from "@/components/states";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { byline, displayName, plural, profileHref, typeLabel } from "@/lib/display";

const HOW_IT_WORKS = [
  {
    title: "Run it before you copy it",
    text: "Fill in a prompt's variables and run it on Claude, Gemini or GPT models with your own API key, side by side, with each answer scored.",
  },
  {
    title: "Fork it with credit",
    text: "Change anyone's prompt in your own copy. The link back to the original author stays, however many forks deep it goes.",
  },
  {
    title: "See why it scored well",
    text: "Published prompts are reviewed for clarity and structure. The score comes with the reasons, so you know what to fix.",
  },
];

export default function LandingPage({ lineage }: { lineage: PromptCard[] }) {
  const featured = useQuery<PromptCard[]>({ queryKey: ["/api/feed", { limit: 6 }] });
  const creators = useQuery<TopCreator[]>({ queryKey: ["/api/creators/top"] });
  const [root, ...forks] = lineage;

  return (
    <>
      <section className="border-b">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:min-h-[calc(100dvh-10rem)] lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div>
            <h1 className="text-balance text-4xl font-semibold tracking-tight sm:text-5xl xl:text-6xl">
              AI prompts you can read, run and fork
            </h1>
            <p className="mt-5 max-w-lg text-pretty text-lg text-muted-foreground">
              Agora is an open library of prompts, agent personas and rules files. Take one that works, make it yours, and
              the original author stays credited.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/explore">Browse the library</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/register">Publish a prompt</Link>
              </Button>
            </div>
          </div>
          {root && <LineagePreview root={root} forks={forks} />}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Trending in the library</h2>
            <p className="mt-1 text-sm text-muted-foreground">Ranked by stars, forks, runs and copies, with newer work given a head start</p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/explore">
              See all
              <ArrowRight />
            </Link>
          </Button>
        </div>
        <Loaded query={featured} skeleton={<PromptGridSkeleton />}>
          {(prompts) => <PromptGrid prompts={prompts} />}
        </Loaded>
      </section>

      <section className="border-y bg-card">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-3">
          {HOW_IT_WORKS.map(({ title, text }) => (
            <div key={title}>
              <h2 className="font-medium">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {!!creators.data?.length && (
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight">Most starred creators</h2>
          <ul className="mt-6 divide-y border-y">
            {creators.data.map((creator) => (
              <li key={creator.id}>
                <Link href={profileHref(creator)} className="flex items-center gap-4 py-4 hover:bg-accent/60">
                  <UserAvatar user={creator} className="size-10" />
                  <span className="w-40 shrink-0">
                    <span className="block truncate font-medium">{displayName(creator)}</span>
                    <span className="block truncate text-sm text-muted-foreground">{byline(creator)}</span>
                  </span>
                  <span className="hidden min-w-0 flex-1 truncate text-sm text-muted-foreground md:block">{creator.bio}</span>
                  <span className="ml-auto shrink-0 text-right text-sm tabular-nums">
                    <span className="block">{plural(creator.totalStars, "star")}</span>
                    <span className="block text-muted-foreground">{plural(creator.promptCount, "prompt")}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** A real prompt from the library, cut in stone, with the real forks that grew from it. */
function LineagePreview({ root, forks }: { root: PromptCard; forks: PromptCard[] }) {
  const branch = (parentId: number): LineageItem[] =>
    forks.filter((f) => f.forkedFromId === parentId).map((f) => ({ ...f, forks: branch(f.id) }));

  return (
    <figure className="min-w-0">
      <Link
        href={`/p/${root.id}`}
        className="block overflow-hidden rounded-lg border bg-card transition-colors hover:border-foreground/30"
      >
        <PromptCover prompt={root} className="h-52 border-b px-6 pt-7 text-sm sm:h-60 sm:pt-6 sm:text-base" />
        <span className="flex items-center gap-3 p-4">
          <UserAvatar user={root.author} className="size-9" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{root.title}</span>
            <span className="block truncate text-sm text-muted-foreground">
              {typeLabel(root.type)} by {byline(root.author)}
            </span>
          </span>
          <QualityBadge score={root.qualityScore} />
        </span>
      </Link>
      <div className="pl-6">
        <LineageBranches items={branch(root.id)} />
      </div>
      <figcaption className="mt-2 pl-6 text-xs text-muted-foreground">
        Every fork leads back to {byline(root.author)}
      </figcaption>
    </figure>
  );
}
