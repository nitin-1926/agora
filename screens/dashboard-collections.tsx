"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ChevronRight, Pencil, Play, Trash2, X } from "lucide-react";
import type { PromptCard } from "@shared/types";
import { Confirm } from "@/components/confirm";
import { PromptRow } from "@/components/prompt-row";
import type { CollectionSummary } from "@/components/save-to-collection";
import { Loaded, Page, PageTitle, RowsSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { plural } from "@/lib/display";
import { apiRequest, refresh } from "@/lib/queryClient";
import { cn } from "@/lib/utils";

function useCollectionChange<T>(mutationFn: (input: T) => Promise<unknown>) {
  const { toast } = useToast();
  return useMutation({
    mutationFn,
    onSuccess: () => refresh("/api/collections"),
    onError: (err) => toast({ description: err.message, variant: "destructive" }),
  });
}

export default function DashboardCollectionsPage() {
  const [name, setName] = useState("");
  const collections = useQuery<CollectionSummary[]>({ queryKey: ["/api/collections"] });
  const create = useCollectionChange(async () => {
    await apiRequest("POST", "/api/collections", { name });
    setName("");
  });

  return (
    <Page>
      <PageTitle hint="Group prompts, then run a whole group as context for one message">Collections</PageTitle>
      <form
        className="mb-6 flex max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) create.mutate(undefined);
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="New collection" aria-label="New collection name" />
        <Button type="submit" disabled={!name.trim() || create.isPending}>
          Create
        </Button>
      </form>
      <Loaded query={collections} skeleton={<RowsSkeleton rows={3} />}>
        {(all) => (
          <ul className="space-y-2">
            {all.map((collection) => (
              <CollectionItem key={collection.id} collection={collection} />
            ))}
          </ul>
        )}
      </Loaded>
    </Page>
  );
}

function CollectionItem({ collection }: { collection: CollectionSummary }) {
  const { id, isDefault } = collection;
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const items = useQuery<PromptCard[]>({ queryKey: [`/api/collections/${id}/items`], enabled: open });
  const rename = useCollectionChange(async (name: string) => {
    await apiRequest("PATCH", `/api/collections/${id}`, { name });
    setRenaming(null);
  });
  const remove = useCollectionChange(() => apiRequest("DELETE", `/api/collections/${id}`));
  const removeItem = useCollectionChange((promptId: number) => apiRequest("DELETE", `/api/collections/${id}/items/${promptId}`));

  return (
    <li className="rounded-lg border bg-card">
      <div className="flex min-h-14 items-center gap-1 pr-2">
        {renaming === null ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-lg px-4 text-left"
          >
            <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} />
            <span className="truncate font-medium">{collection.name}</span>
            <span className="shrink-0 text-sm text-muted-foreground">{plural(collection.itemCount, "prompt")}</span>
          </button>
        ) : (
          <form
            className="flex flex-1 gap-2 px-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (renaming.trim()) rename.mutate(renaming);
            }}
          >
            <Input
              autoFocus
              value={renaming}
              maxLength={100}
              aria-label="Collection name"
              onChange={(e) => setRenaming(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setRenaming(null)}
            />
            <Button type="submit" disabled={!renaming.trim() || rename.isPending}>
              Rename
            </Button>
            <Button type="button" variant="ghost" onClick={() => setRenaming(null)}>
              Cancel
            </Button>
          </form>
        )}
        {renaming === null && (
          <>
            {collection.itemCount > 0 && (
              <Button asChild size="icon" variant="ghost">
                <Link href={`/run?collectionId=${id}`} aria-label={`Run ${collection.name}`}>
                  <Play />
                </Link>
              </Button>
            )}
            {!isDefault && (
              <>
                <Button size="icon" variant="ghost" aria-label={`Rename ${collection.name}`} onClick={() => setRenaming(collection.name)}>
                  <Pencil />
                </Button>
                <Confirm
                  title={`Delete "${collection.name}"?`}
                  text="The prompts in it stay where they are."
                  action="Delete"
                  onConfirm={() => remove.mutate(undefined)}
                >
                  <Button size="icon" variant="ghost" aria-label={`Delete ${collection.name}`} disabled={remove.isPending}>
                    <Trash2 />
                  </Button>
                </Confirm>
              </>
            )}
          </>
        )}
      </div>
      {open && (
        <div className="border-t">
          <Loaded query={items} skeleton={<RowsSkeleton rows={2} className="h-12" />}>
            {(prompts) =>
              prompts.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                  {isDefault ? "Prompts you star are kept here" : "Save prompts here from any prompt page"}
                </p>
              ) : (
                <ul className="divide-y">
                  {prompts.map((prompt) => (
                    <PromptRow key={prompt.id} prompt={prompt}>
                      {!isDefault && (
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Remove ${prompt.title} from ${collection.name}`}
                          disabled={removeItem.isPending}
                          onClick={() => removeItem.mutate(prompt.id)}
                        >
                          <X />
                        </Button>
                      )}
                    </PromptRow>
                  ))}
                </ul>
              )
            }
          </Loaded>
        </div>
      )}
    </li>
  );
}
