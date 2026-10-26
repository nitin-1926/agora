"use client";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ImagePlus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { type PromptType } from "@/lib/display";
import { fitImage } from "@/lib/image";

const MAX_CONTENT = 20_000;
const MAX_TAGS = 5;

const PLACEHOLDERS: Record<PromptType, string> = {
  prompt: "Write a {{tone}} product update about {{feature}}.\n\nInclude:\n- what changed\n- who it helps",
  persona: "You are a senior code reviewer.\n\nYour role:\n- …\n\nWhen something is unclear, ask before assuming.",
  rules: "# Project rules\n\n## Code style\n- …\n\n## Before you finish\n- Run the tests",
};

type Errors = Partial<Record<"title" | "description" | "content", string>>;

function CoverButtons({ hasCover, onChange }: { hasCover: boolean; onChange: (cover: string | null) => void }) {
  const { toast } = useToast();
  return (
    <div className="mt-2 flex gap-2">
      <Button asChild variant="outline" size="sm" className="flex-1">
        <label className="cursor-pointer focus-within:ring-2 focus-within:ring-ring">
          <ImagePlus />
          {hasCover ? "Change cover" : "Add a cover image"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                onChange(await fitImage(file, { width: 1280, height: 720, maxChars: 480_000 }));
              } catch (err) {
                toast({ description: (err as Error).message, variant: "destructive" });
              }
            }}
          />
        </label>
      </Button>
      {hasCover && (
        <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Remove cover" onClick={() => onChange(null)}>
          <Trash2 />
        </Button>
      )}
    </div>
  );
}

function TagInput({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState("");
  const { data: known = [] } = useQuery<{ tag: string }[]>({ queryKey: ["/api/tags"] });
  const full = tags.length >= MAX_TAGS;

  function add() {
    const tag = text.trim().toLowerCase();
    if (tag && !tags.includes(tag) && !full) onChange([...tags, tag]);
    setText("");
  }

  return (
    <Field label="Tags" hint={full ? `That's the limit of ${MAX_TAGS}` : `Press Enter after each one, up to ${MAX_TAGS}`}>
      {(p) => (
        <>
          {tags.length > 0 && (
            <ul className="mb-2 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <li key={tag} className="flex items-center gap-1 rounded border bg-card py-0.5 pl-2 pr-0.5 text-xs">
                  {tag}
                  <button
                    type="button"
                    aria-label={`Remove ${tag}`}
                    onClick={() => onChange(tags.filter((t) => t !== tag))}
                    className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Input
            {...p}
            list="known-tags"
            value={text}
            maxLength={50}
            disabled={full}
            onChange={(e) => setText(e.target.value)}
            onBlur={add}
            onKeyDown={(e) => {
              if ((e.key === "Enter" && !e.nativeEvent.isComposing) || e.key === ",") {
                e.preventDefault();
                add();
              }
            }}
          />
          <datalist id="known-tags">
            {known
              .filter(({ tag }) => !tags.includes(tag))
              .map(({ tag }) => (
                <option key={tag} value={tag} />
              ))}
          </datalist>
        </>
      )}
    </Field>
  );
}

/** Asks before unsaved work is lost to a closed tab or a link. */
function useLeaveWarning(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a[href]");
      if (!link || link.getAttribute("target") === "_blank" || e.metaKey || e.ctrlKey) return;
      if (!window.confirm("Leave without saving? Your changes will be lost.")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [active]);
}