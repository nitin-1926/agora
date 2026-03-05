import { useState } from "react";
import { Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { DashboardSidebar } from "./dashboard";
import { Plus, Trash2, ChevronDown, ChevronRight, X, Play } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { Collection, Prompt } from "@shared/schema";

function CollectionCard({ collection }: { collection: Collection }) {
  const [expanded, setExpanded] = useState(false);
  const { toast } = useToast();

  const { data: items, isLoading: itemsLoading } = useQuery<Prompt[]>({
    queryKey: ["/api/collections", collection.id, "items"],
    enabled: expanded,
  });

  const deleteCollectionMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/collections/${collection.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      toast({ description: "Collection deleted" });
    },
    onError: () => {
      toast({ description: "Failed to delete collection", variant: "destructive" });
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: async (promptId: number) => {
      await apiRequest("DELETE", `/api/collections/${collection.id}/items/${promptId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/collections", collection.id, "items"] });
      toast({ description: "Removed from collection" });
    },
    onError: () => {
      toast({ description: "Failed to remove item", variant: "destructive" });
    },
  });

  return (
    <Card className="p-4" data-testid={`card-collection-${collection.id}`}>
      <div className="flex items-center justify-between gap-3">
        <button
          className="flex items-center gap-2 min-w-0 flex-1 text-left"
          onClick={() => setExpanded(!expanded)}
          data-testid={`button-toggle-collection-${collection.id}`}
        >
          {expanded ? <ChevronDown className="w-4 h-4 flex-shrink-0" /> : <ChevronRight className="w-4 h-4 flex-shrink-0" />}
          <span className="text-sm font-medium truncate" data-testid={`text-collection-name-${collection.id}`}>
            {collection.name}
          </span>
        </button>

        <div className="flex items-center gap-1">
          <Button asChild size="icon" variant="ghost" data-testid={`button-run-collection-${collection.id}`}>
            <Link href={`/collections/${collection.id}/run`}>
              <Play className="w-4 h-4" />
            </Link>
          </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="icon" variant="ghost" data-testid={`button-delete-collection-${collection.id}`}>
              <Trash2 className="w-4 h-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete collection</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete "{collection.name}"? The prompts inside won't be deleted.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel data-testid={`button-cancel-delete-collection-${collection.id}`}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => deleteCollectionMutation.mutate()}
                data-testid={`button-confirm-delete-collection-${collection.id}`}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t">
          {itemsLoading ? (
            <div className="space-y-2">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : items && items.length > 0 ? (
            <div className="space-y-2">
              {items.map((prompt) => (
                <div key={prompt.id} className="flex items-center justify-between gap-3" data-testid={`item-prompt-${prompt.id}`}>
                  <Link href={`/p/${prompt.id}`}>
                    <div className="flex items-center gap-2 min-w-0 cursor-pointer flex-wrap">
                      <Badge
                        variant="secondary"
                        className={`text-xs no-default-hover-elevate no-default-active-elevate ${
                          prompt.type === "persona"
                            ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
                            : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                        }`}
                      >
                        {prompt.type === "persona" ? "Persona" : "Prompt"}
                      </Badge>
                      <span className="text-sm truncate">{prompt.title}</span>
                    </div>
                  </Link>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => removeItemMutation.mutate(prompt.id)}
                    data-testid={`button-remove-item-${prompt.id}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-2" data-testid="text-empty-collection">
              No items in this collection yet.
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

export default function DashboardCollectionsPage() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const [newCollectionName, setNewCollectionName] = useState("");

  const { data: collections, isLoading } = useQuery<Collection[]>({
    queryKey: ["/api/collections"],
    enabled: isAuthenticated,
  });

  const createMutation = useMutation({
    mutationFn: async (name: string) => {
      await apiRequest("POST", "/api/collections", { name });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      setNewCollectionName("");
      toast({ description: "Collection created" });
    },
    onError: () => {
      toast({ description: "Failed to create collection", variant: "destructive" });
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCollectionName.trim();
    if (!name) return;
    createMutation.mutate(name);
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold" data-testid="text-login-required">Log in to manage your collections</h1>
        <p className="text-muted-foreground mt-2 mb-6">You need to be logged in to view your collections.</p>
        <Button asChild data-testid="button-login-redirect">
          <a href="/api/login">Log in</a>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-col lg:flex-row gap-8">
        <div className="lg:w-48 flex-shrink-0">
          <DashboardSidebar />
        </div>

        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-bold mb-6" data-testid="text-page-title">Collections</h1>

          <form onSubmit={handleCreate} className="flex items-center gap-2 mb-6 flex-wrap" data-testid="form-create-collection">
            <Input
              placeholder="New collection name..."
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              className="max-w-xs"
              data-testid="input-collection-name"
            />
            <Button
              type="submit"
              size="sm"
              disabled={!newCollectionName.trim() || createMutation.isPending}
              data-testid="button-create-collection"
            >
              <Plus className="w-4 h-4 mr-1" />
              Create
            </Button>
          </form>

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : collections && collections.length > 0 ? (
            <div className="space-y-3">
              {collections.map((collection) => (
                <CollectionCard key={collection.id} collection={collection} />
              ))}
            </div>
          ) : (
            <Card className="p-8 text-center">
              <p className="text-muted-foreground" data-testid="text-empty-state">
                No collections yet. Create one to organize your favorite prompts.
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
