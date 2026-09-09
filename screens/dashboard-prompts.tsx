"use client";

import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { PromptCard } from "@shared/types";
import { Confirm } from "@/components/confirm";
import { PromptRow } from "@/components/prompt-row";
import { EmptyState, Loaded, Page, PageTitle, RowsSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, refreshPrompts } from "@/lib/queryClient";

export default function DashboardPromptsPage() {
  const { toast } = useToast();
  const prompts = useQuery<PromptCard[]>({ queryKey: ["/api/dashboard/prompts"] });
  const remove = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/prompts/${id}`),
    onSuccess: async () => {
      await refreshPrompts();
      toast({ description: "Deleted" });
    },
    onError: (err) => toast({ description: err.message, variant: "destructive" }),
  });

  return (
    <Page>
      <PageTitle
        action={
          <Button asChild className="sm:hidden">
            <Link href="/create">
              <Plus />
              New prompt
            </Link>
          </Button>
        }
      >
        Your prompts
      </PageTitle>
      <Loaded query={prompts} skeleton={<RowsSkeleton />}>
        {(all) =>
          all.length === 0 ? (
            <EmptyState title="Nothing here yet">Drafts and published prompts are listed here.</EmptyState>
          ) : (
            <ul className="divide-y rounded-lg border bg-card">
              {all.map((prompt) => (
                <PromptRow key={prompt.id} prompt={prompt}>
                  <Button asChild size="icon" variant="ghost">
                    <Link href={`/create?edit=${prompt.id}`} aria-label={`Edit ${prompt.title}`}>
                      <Pencil />
                    </Link>
                  </Button>
                  <Confirm
                    title={`Delete "${prompt.title}"?`}
                    text="Its stars and comments go with it. Forks other people made are kept."
                    action="Delete"
                    onConfirm={() => remove.mutate(prompt.id)}
                  >
                    <Button size="icon" variant="ghost" aria-label={`Delete ${prompt.title}`} disabled={remove.isPending}>
                      <Trash2 />
                    </Button>
                  </Confirm>
                </PromptRow>
              ))}
            </ul>
          )
        }
      </Loaded>
    </Page>
  );
}
