"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, FolderPlus, Plus } from "lucide-react";
import type { Collection } from "@shared/schema";
import { Loaded, RowsSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, refresh } from "@/lib/queryClient";

export type CollectionSummary = Collection & { itemCount: number; hasPrompt: boolean };

export function SaveToCollection({ promptId, compact = false }: { promptId: number; compact?: boolean }) {
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  if (!isAuthenticated) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size={compact ? "icon" : "default"} variant={compact ? "ghost" : "outline"} aria-label="Save to a collection">
          <FolderPlus />
          {!compact && "Save"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2" align="end">
        <CollectionPicker promptId={promptId} />
      </PopoverContent>
    </Popover>
  );
}

function CollectionPicker({ promptId }: { promptId: number }) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const collections = useQuery<CollectionSummary[]>({ queryKey: ["/api/collections", { promptId }] });
  const settled = {
    onSuccess: () => refresh("/api/collections"),
    onError: (err: Error) => toast({ description: err.message, variant: "destructive" }),
  };
  const toggle = useMutation({
    mutationFn: ({ id, hasPrompt }: CollectionSummary) =>
      hasPrompt
        ? apiRequest("DELETE", `/api/collections/${id}/items/${promptId}`)
        : apiRequest("POST", `/api/collections/${id}/items`, { promptId }),
    ...settled,
  });
  const create = useMutation({
    mutationFn: async () => {
      const { id } = await apiRequest<Collection>("POST", "/api/collections", { name });
      setName("");
      await apiRequest("POST", `/api/collections/${id}/items`, { promptId });
    },
    ...settled,
  });

  return (
    <>
      <p className="px-2 pb-2 pt-1 text-sm font-medium">Save to a collection</p>
      <Loaded query={collections} skeleton={<RowsSkeleton rows={2} className="h-8" />}>
        {(all) => {
          const own = all.filter((c) => !c.isDefault);
          return own.length === 0 ? (
            <p className="px-2 pb-2 text-sm text-muted-foreground">Name a collection to put this prompt in. Starred prompts go to Favourites.</p>
          ) : (
            <ul className="max-h-48 overflow-y-auto">
              {own.map((collection) => (
                <li key={collection.id}>
                  <button
                    type="button"
                    aria-pressed={collection.hasPrompt}
                    disabled={toggle.isPending}
                    onClick={() => toggle.mutate(collection)}
                    className="flex h-9 w-full items-center gap-2 rounded px-2 text-left text-sm hover:bg-accent focus-visible:ring-inset focus-visible:ring-offset-0"
                  >
                    <span className="flex-1 truncate">{collection.name}</span>
                    {collection.hasPrompt && <Check className="size-4 text-primary" />}
                  </button>
                </li>
              ))}
            </ul>
          );
        }}
      </Loaded>
      <form
        className="mt-2 flex gap-1 border-t pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) create.mutate();
        }}
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          placeholder="New collection"
          aria-label="New collection name"
          className="h-8"
        />
        <Button type="submit" size="icon" variant="ghost" className="size-8" disabled={!name.trim() || create.isPending} aria-label="Create and save">
          <Plus />
        </Button>
      </form>
    </>
  );
}
