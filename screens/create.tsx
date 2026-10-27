"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ImagePlus, Trash2, Undo2, WandSparkles, X } from "lucide-react";
import { ENHANCE_COST } from "@shared/economy";
import type { Prompt } from "@shared/schema";
import type { PromptDetail } from "@shared/types";
import { extractVariables } from "@shared/variables";
import { Confirm } from "@/components/confirm";
import { PromptCover } from "@/components/prompt-cover";
import { Page } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { PROMPT_TYPES, byline, plural, typeLabel, type PromptType } from "@/lib/display";
import { fitImage } from "@/lib/image";
import { apiRequest, refresh, refreshPrompts } from "@/lib/queryClient";
import { postSSE } from "@/lib/streaming";
import { cn } from "@/lib/utils";

const MAX_CONTENT = 20_000;
const MAX_TAGS = 5;

const PLACEHOLDERS: Record<PromptType, string> = {
  prompt: "Write a {{tone}} product update about {{feature}}.\n\nInclude:\n- what changed\n- who it helps",
  persona: "You are a senior code reviewer.\n\nYour role:\n- …\n\nWhen something is unclear, ask before assuming.",
  rules: "# Project rules\n\n## Code style\n- …\n\n## Before you finish\n- Run the tests",
};

type Errors = Partial<Record<"title" | "description" | "content", string>>;

export default function CreateScreen({ initial }: { initial?: PromptDetail }) {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [form, setForm] = useState({
    type: (initial?.type ?? "prompt") as PromptType,
    title: initial?.title ?? "",
    description: initial?.description ?? "",
    content: initial?.content ?? "",
    tags: initial?.tags ?? [],
  });
  // Undefined means untouched, so an unchanged cover isn't uploaded again.
  const [cover, setCover] = useState<string | null>();
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [beforeEnhance, setBeforeEnhance] = useState<string | null>(null);
  const enhancing = useRef<AbortController | null>(null);
  const [isEnhancing, setIsEnhancing] = useState(false);

  const isPublished = initial?.status === "published";
  const coverUrl = cover === undefined ? (initial?.coverUrl ?? null) : cover;
  const variables = extractVariables(form.content);

  function change(patch: Partial<typeof form>) {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in patch))));
    setDirty(true);
  }

  useEffect(() => () => enhancing.current?.abort(), []);
  useLeaveWarning(dirty);

  const save = useMutation({
    mutationFn: (status: Prompt["status"]) => {
      const body = { ...form, status, coverImage: cover };
      return initial
        ? apiRequest<Prompt>("PATCH", `/api/prompts/${initial.id}`, body)
        : apiRequest<Prompt>("POST", "/api/prompts", body);
    },
    onSuccess: async (saved) => {
      setDirty(false);
      await refreshPrompts();
      toast({
        description: saved.status === "draft" ? "Saved as a draft" : isPublished ? "Updated" : "Published",
      });
      router.replace(`/p/${saved.id}`); // Back must not reopen the editor with the old text
    },
    onError: (err) => toast({ description: err.message, variant: "destructive" }),
  });

  function submit(status: Prompt["status"]) {
    const found: Errors = {};
    if (!form.title.trim()) found.title = "Give it a title";
    if (status === "published") {
      if (!form.description.trim()) found.description = "Say what it does and when to use it";
      if (!form.content.trim()) found.content = "Write the prompt first";
    }
    setErrors(found);
    const [first] = Object.keys(found);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    else save.mutate(status);
  }

  async function enhance() {
    const original = form.content;
    const abort = new AbortController();
    enhancing.current = abort;
    setIsEnhancing(true);
    let text = "";
    let finished = false;
    try {
      for await (const event of postSSE<{ content?: string; done?: boolean; error?: string }>(
        "/api/enhance",
        { content: original, type: form.type },
        abort.signal
      )) {
        if (event.error) throw new Error(event.error);
        if (event.done) finished = true;
        if (event.content) {
          text += event.content;
          setForm((current) => ({ ...current, content: text }));
        }
      }
      if (!finished || !text.trim()) throw new Error("The rewrite stopped early. Your text is unchanged.");
      change({ content: text.trim().slice(0, MAX_CONTENT) });
      setBeforeEnhance(original);
    } catch (err) {
      setForm((current) => ({ ...current, content: original }));
      if (!abort.signal.aborted) toast({ description: (err as Error).message, variant: "destructive" });
    } finally {
      refresh("/api/credits");
      setIsEnhancing(false);
    }
  }

  const busy = save.isPending || isEnhancing;

  return (
    <Page>
      <h1 className="text-2xl font-semibold tracking-tight">
        {initial ? `Edit ${typeLabel(form.type).toLowerCase()}` : "Write something worth forking"}
      </h1>
      {initial?.parent && (
        <p className="mt-1 text-sm text-muted-foreground">Forked from {byline(initial.parent.author)}, who stays credited</p>
      )}

      <form ref={formRef} onSubmit={(e) => e.preventDefault()} className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-6">
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Type</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {(Object.keys(PROMPT_TYPES) as PromptType[]).map((type) => (
                <label
                  key={type}
                  className={cn(
                    "cursor-pointer rounded-md border bg-card p-3 focus-within:ring-2 focus-within:ring-ring hover:border-foreground/40",
                    form.type === type && "border-primary hover:border-primary"
                  )}
                >
                  <input
                    type="radio"
                    name="type"
                    value={type}
                    checked={form.type === type}
                    onChange={() => change({ type })}
                    className="sr-only"
                  />
                  <span className={cn("block text-sm font-medium", form.type === type && "text-primary")}>
                    {PROMPT_TYPES[type].label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{PROMPT_TYPES[type].hint}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <Field label="Title" error={errors.title}>
            {(p) => (
              <Input {...p} name="title" maxLength={200} value={form.title} onChange={(e) => change({ title: e.target.value })} />
            )}
          </Field>

          <Field label="Description" error={errors.description} hint={`What it does and when to use it. ${form.description.length}/300`}>
            {(p) => (
              <Textarea
                {...p}
                name="description"
                rows={2}
                maxLength={300}
                value={form.description}
                onChange={(e) => change({ description: e.target.value })}
              />
            )}
          </Field>

          <Field
            label="Text"
            error={errors.content}
            hint={
              variables.length > 0
                ? `People will fill in: ${variables.join(", ")}`
                : "Markdown works. Put {{double braces}} around anything the reader should fill in."
            }
            aside={
              <div className="flex gap-1">
                {beforeEnhance !== null && !isEnhancing && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      change({ content: beforeEnhance });
                      setBeforeEnhance(null);
                    }}
                  >
                    <Undo2 />
                    Undo rewrite
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={save.isPending || (!isEnhancing && !form.content.trim())}
                  onClick={() => (isEnhancing ? enhancing.current?.abort() : enhance())}
                >
                  <WandSparkles />
                  {isEnhancing ? "Stop rewriting" : `Enhance with AI (${plural(ENHANCE_COST, "credit")})`}
                </Button>
              </div>
            }
          >
            {(p) => (
              <Textarea
                {...p}
                name="content"
                readOnly={isEnhancing}
                aria-busy={isEnhancing}
                maxLength={MAX_CONTENT}
                value={form.content}
                onChange={(e) => change({ content: e.target.value })}
                placeholder={PLACEHOLDERS[form.type]}
                className="min-h-80 resize-y font-mono leading-relaxed"
              />
            )}
          </Field>

          <TagInput tags={form.tags} onChange={(tags) => change({ tags })} />
        </div>

        <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
          <div>
            <p className="mb-1.5 text-sm font-medium">How it will look</p>
            <Card className="overflow-hidden">
              <PromptCover prompt={{ coverUrl, excerpt: form.content.slice(0, 320) || PLACEHOLDERS[form.type] }} className="h-36 border-b" />
              <div className="p-4">
                <p className="text-xs text-muted-foreground">{typeLabel(form.type)}</p>
                <p className="mt-1 break-words font-medium leading-snug">{form.title || "Untitled"}</p>
                <p className="mt-1 line-clamp-2 break-words text-sm text-muted-foreground">{form.description}</p>
                <p className="mt-3 text-xs text-muted-foreground">{byline(user)}</p>
              </div>
            </Card>
            <CoverButtons
              hasCover={!!coverUrl}
              onChange={(value) => {
                setCover(value);
                setDirty(true);
              }}
            />
          </div>

          <div className="space-y-2 border-t pt-6">
            <Button type="button" className="w-full" disabled={busy} onClick={() => submit("published")}>
              {save.isPending ? "Saving…" : isPublished ? "Update" : "Publish"}
            </Button>
            {isPublished ? (
              <Confirm
                title="Unpublish this prompt?"
                text="It goes back to being a draft only you can see. Stars, comments and forks are kept."
                action="Unpublish"
                onConfirm={() => submit("draft")}
              >
                <Button type="button" variant="outline" className="w-full" disabled={busy}>
                  Unpublish
                </Button>
              </Confirm>
            ) : (
              <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={() => submit("draft")}>
                Save draft
              </Button>
            )}
            <p className="text-xs text-muted-foreground">Published prompts are public and get a quality score</p>
          </div>
        </aside>
      </form>
    </Page>
  );
}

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
