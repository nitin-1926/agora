"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import type { CommentWithUser } from "@shared/types";
import { Confirm } from "@/components/confirm";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { UserAvatar } from "@/components/user-avatar";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { byline, profileHref, timeAgo } from "@/lib/display";
import { apiRequest, refresh } from "@/lib/queryClient";

const MAX = 2000;

function CommentItem({ comment, ownerId, canReply = false }: { comment: CommentWithUser; ownerId: string; canReply?: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [replying, setReplying] = useState(false);
  const remove = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/comments/${comment.id}`),
    onSuccess: () => refresh(`/api/prompts/${comment.promptId}/comments`),
    onError: (err) => toast({ description: err.message, variant: "destructive" }),
  });

  if (comment.isDeleted) return <p className="text-sm text-muted-foreground">This comment was deleted</p>;
  const mayDelete = user && (user.id === comment.userId || user.id === ownerId);

  return (
    <div className="flex gap-3">
      <UserAvatar user={comment.user} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          {comment.user ? (
            <Link href={profileHref(comment.user)} className="font-medium underline-offset-4 hover:underline">
              {byline(comment.user)}
            </Link>
          ) : (
            <span className="font-medium">Deleted account</span>
          )}
          {comment.userId === ownerId && <span className="text-xs text-primary">Author</span>}
          <time className="text-xs text-muted-foreground" suppressHydrationWarning>
            {timeAgo(comment.createdAt)}
          </time>
        </p>
        <Markdown className="mt-1 prose-p:my-1">{comment.content ?? ""}</Markdown>
        <div className="-ml-3 mt-1 flex">
          {user && canReply && (
            <Button variant="ghost" size="sm" className="text-muted-foreground" aria-expanded={replying} onClick={() => setReplying(!replying)}>
              Reply
            </Button>
          )}
          {mayDelete && (
            <Confirm title="Delete this comment?" text="It can't be brought back." action="Delete" onConfirm={() => remove.mutate()}>
              <Button variant="ghost" size="sm" className="text-muted-foreground" disabled={remove.isPending}>
                Delete
              </Button>
            </Confirm>
          )}
        </div>
        {replying && <CommentForm promptId={comment.promptId} parentId={comment.id} onDone={() => setReplying(false)} />}
      </div>
    </div>
  );
}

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