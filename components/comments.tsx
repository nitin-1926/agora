"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, refresh } from "@/lib/queryClient";

const MAX = 2000;

function CommentForm({ promptId, parentId, onDone }: { promptId: number; parentId?: number; onDone?: () => void }) {
  const { toast } = useToast();
  const [content, setContent] = useState("");
  const post = useMutation({
    mutationFn: () => apiRequest("POST", `/api/prompts/${promptId}/comments`, { content, parentId }),
    onSuccess: async () => {
      setContent("");
      await refresh(`/api/prompts/${promptId}/comments`);
      onDone?.();
    },
    onError: (err) => toast({ description: err.message, variant: "destructive" }),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (content.trim()) post.mutate();
      }}
    >
      <Textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        maxLength={MAX}
        autoFocus={!!parentId}
        aria-label={parentId ? "Your reply" : "Your comment"}
        placeholder={parentId ? "Write a reply" : "What worked, or what would you change?"}
      />
      <div className="mt-2 flex items-center justify-end gap-2">
        {content.length > MAX - 200 && (
          <span className="mr-auto text-xs tabular-nums text-muted-foreground">
            {content.length}/{MAX}
          </span>
        )}
        {onDone && (
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" disabled={!content.trim() || post.isPending}>
          {post.isPending ? "Posting…" : parentId ? "Reply" : "Comment"}
        </Button>
      </div>
    </form>
  );
}