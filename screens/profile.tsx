"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import type { PromptCard } from "@shared/types";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useLoginGate } from "@/hooks/use-prompt-actions";
import { useToast } from "@/hooks/use-toast";
import { plural } from "@/lib/display";
import { apiRequest, refresh, refreshPrompts } from "@/lib/queryClient";

/** Agora has no follow graph: backing a creator means starring everything they've published. */
function StarAll({ creatorId, prompts }: { creatorId: string; prompts: PromptCard[] }) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const gate = useLoginGate();
  const { data: starred = [] } = useQuery<number[]>({ queryKey: ["/api/stars"], enabled: isAuthenticated });
  const allStarred = prompts.length > 0 && prompts.every((p) => starred.includes(p.id));
  const mutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/users/${creatorId}/stars`, { starred: !allStarred }),
    onSuccess: () => {
      refresh("/api/stars");
      return refreshPrompts();
    },
    onError: (err) => toast({ description: err.message, variant: "destructive" }),
  });
  if (prompts.length === 0) return null;
  return (
    <Button variant={allStarred ? "outline" : "default"} aria-pressed={allStarred} disabled={mutation.isPending} onClick={() => gate(() => mutation.mutate())}>
      <Star className={allStarred ? "fill-primary text-primary" : undefined} />
      {allStarred ? "All starred" : `Star all ${plural(prompts.length, "prompt")}`}
    </Button>
  );
}