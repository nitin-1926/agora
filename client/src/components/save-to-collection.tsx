import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { FolderPlus, Check, Plus, Heart, Loader2 } from "lucide-react";
import type { Collection } from "@shared/schema";

interface SaveToCollectionButtonProps {
  promptId: number;
  size?: "icon" | "sm" | "default";
}

export function SaveToCollectionButton({ promptId, size = "icon" }: SaveToCollectionButtonProps) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState("");

  const { data: collections } = useQuery<Collection[]>({
    queryKey: ["/api/collections"],
    enabled: isAuthenticated && open,
  });

  const { data: promptCollectionIds } = useQuery<number[]>({
    queryKey: ["/api/prompts", promptId, "collections"],
    enabled: isAuthenticated && open,
  });

  const addMutation = useMutation({
    mutationFn: async (collectionId: number) => {
      await apiRequest("POST", `/api/collections/${collectionId}/items`, { promptId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/prompts", promptId, "collections"] });
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      toast({ description: "Added to collection" });
    },
    onError: () => {
      toast({ description: "Failed to add to collection", variant: "destructive" });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (collectionId: number) => {
      await apiRequest("DELETE", `/api/collections/${collectionId}/items/${promptId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/prompts", promptId, "collections"] });
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      toast({ description: "Removed from collection" });
    },
    onError: () => {
      toast({ description: "Failed to remove from collection", variant: "destructive" });
    },
  });

  const createMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiRequest("POST", "/api/collections", { name });
      const col = await res.json();
      await apiRequest("POST", `/api/collections/${col.id}/items`, { promptId });
      return col;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prompts", promptId, "collections"] });
      setNewName("");
      toast({ description: "Created collection and added prompt" });
    },
    onError: () => {
      toast({ description: "Failed to create collection", variant: "destructive" });
    },
  });

  const handleToggle = (collectionId: number, isIn: boolean) => {
    if (isIn) {
      removeMutation.mutate(collectionId);
    } else {
      addMutation.mutate(collectionId);
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createMutation.mutate(newName.trim());
  };

  if (!isAuthenticated) return null;

  const isMutating = addMutation.isPending || removeMutation.isPending || createMutation.isPending;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          size={size}
          variant="ghost"
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
          data-testid={`button-save-collection-${promptId}`}
        >
          <FolderPlus className="w-3.5 h-3.5" />
          {size !== "icon" && <span className="ml-1">Save</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-64 p-2"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
        align="end"
      >
        <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-2 py-1 mb-1">
          Save to Collection
        </div>
        <div className="max-h-48 overflow-y-auto space-y-0.5">
          {collections?.map((col) => {
            const isIn = promptCollectionIds?.includes(col.id) ?? false;
            return (
              <button
                key={col.id}
                className={`w-full flex items-center gap-2 px-2 py-1.5 text-sm rounded text-left ${col.isDefault ? "opacity-60 cursor-default" : "hover:bg-accent"}`}
                onClick={() => !col.isDefault && handleToggle(col.id, isIn)}
                disabled={isMutating || col.isDefault}
                title={col.isDefault ? "Use the star button to add/remove favourites" : undefined}
                data-testid={`collection-option-${col.id}`}
              >
                {col.isDefault ? (
                  <Heart className="w-3.5 h-3.5 flex-shrink-0 text-red-500" />
                ) : (
                  <div className="w-3.5 h-3.5 flex-shrink-0" />
                )}
                <span className="flex-1 truncate">{col.name}</span>
                {isIn && <Check className="w-3.5 h-3.5 flex-shrink-0 text-green-500" />}
              </button>
            );
          })}
        </div>
        <div className="border-t mt-2 pt-2">
          <form onSubmit={handleCreate} className="flex items-center gap-1">
            <Input
              placeholder="New collection..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="h-7 text-xs"
              data-testid="input-new-collection-name"
            />
            <Button
              type="submit"
              size="icon"
              variant="ghost"
              className="h-7 w-7 flex-shrink-0"
              disabled={!newName.trim() || isMutating}
              data-testid="button-create-inline-collection"
            >
              {createMutation.isPending ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Plus className="w-3 h-3" />
              )}
            </Button>
          </form>
        </div>
      </PopoverContent>
    </Popover>
  );
}
