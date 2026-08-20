"use client";
import { useState } from "react";
import type { PromptDetail } from "@shared/types";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { WithVariables } from "@/components/variables";
import { cn } from "@/lib/utils";

const LONG = 1800;
const SCORE_WAIT_MS = 90_000;

const awaitingScore = (prompt: PromptDetail | undefined) =>
  prompt?.status === "published" &&
  prompt.qualityScore === null &&
  Date.now() - new Date(prompt.updatedAt).getTime() < SCORE_WAIT_MS;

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