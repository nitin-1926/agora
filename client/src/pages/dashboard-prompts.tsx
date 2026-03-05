import { Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { DashboardSidebar } from "./dashboard";
import { ExternalLink, Pencil, Trash2, Plus } from "lucide-react";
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
import type { Prompt } from "@shared/schema";

export default function DashboardPromptsPage() {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const { data: prompts, isLoading } = useQuery<Prompt[]>({
    queryKey: ["/api/dashboard/prompts"],
    enabled: isAuthenticated,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/prompts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/prompts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      toast({ description: "Prompt deleted successfully" });
    },
    onError: () => {
      toast({ description: "Failed to delete prompt", variant: "destructive" });
    },
  });

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold" data-testid="text-login-required">Log in to manage your content</h1>
        <p className="text-muted-foreground mt-2 mb-6">You need to be logged in to view your prompts.</p>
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
          <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
            <h1 className="text-2xl font-bold" data-testid="text-page-title">My Content</h1>
            <Link href="/create">
              <Button size="sm" data-testid="button-create-new">
                <Plus className="w-4 h-4 mr-1" />
                New
              </Button>
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : prompts && prompts.length > 0 ? (
            <div className="space-y-2">
              {prompts.map((prompt) => (
                <Card key={prompt.id} className="p-4" data-testid={`card-prompt-${prompt.id}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1 flex-wrap">
                      <Badge
                        variant="secondary"
                        className={`text-xs no-default-hover-elevate no-default-active-elevate ${
                          prompt.type === "persona"
                            ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
                            : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                        }`}
                        data-testid={`badge-type-${prompt.id}`}
                      >
                        {prompt.type === "persona" ? "Persona" : "Prompt"}
                      </Badge>
                      <span className="text-sm font-medium truncate" data-testid={`text-title-${prompt.id}`}>
                        {prompt.title}
                      </span>
                      <Badge
                        variant="outline"
                        className={`text-xs no-default-hover-elevate no-default-active-elevate ${
                          prompt.status === "published"
                            ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
                            : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300"
                        }`}
                        data-testid={`badge-status-${prompt.id}`}
                      >
                        {prompt.status}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      <div className="text-xs text-muted-foreground mr-2 hidden sm:flex items-center gap-3 flex-wrap">
                        <span data-testid={`text-stars-${prompt.id}`}>{prompt.starCount} stars</span>
                        <span data-testid={`text-copies-${prompt.id}`}>{prompt.copyCount} copies</span>
                        <span data-testid={`text-views-${prompt.id}`}>{prompt.viewCount} views</span>
                      </div>

                      {prompt.status === "published" && (
                        <Link href={`/p/${prompt.id}`}>
                          <Button size="icon" variant="ghost" data-testid={`button-view-${prompt.id}`}>
                            <ExternalLink className="w-4 h-4" />
                          </Button>
                        </Link>
                      )}

                      <Link href={`/create?edit=${prompt.id}`}>
                        <Button size="icon" variant="ghost" data-testid={`button-edit-${prompt.id}`}>
                          <Pencil className="w-4 h-4" />
                        </Button>
                      </Link>

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="icon" variant="ghost" data-testid={`button-delete-${prompt.id}`}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete prompt</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete "{prompt.title}"? This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel data-testid={`button-cancel-delete-${prompt.id}`}>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteMutation.mutate(prompt.id)}
                              data-testid={`button-confirm-delete-${prompt.id}`}
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="p-8 text-center">
              <p className="text-muted-foreground mb-4" data-testid="text-empty-state">You haven't created any prompts yet.</p>
              <Link href="/create">
                <Button data-testid="button-create-first">Create your first prompt</Button>
              </Link>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
