import { useParams, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Copy,
  Download,
  Star,
  Share2,
  Play,
  Eye,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Clock,
  Reply,
  Check,
  ExternalLink,
} from "lucide-react";
import { SiX } from "react-icons/si";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { SaveToCollectionButton } from "@/components/save-to-collection";
import type { Prompt, Comment, User } from "@shared/schema";

const CONTENT_COLLAPSE_THRESHOLD = 500;

function formatDate(date: string | Date | null | undefined) {
  if (!date) return "";
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatRelativeTime(date: string | Date | null | undefined) {
  if (!date) return "";
  const now = new Date();
  const d = new Date(date);
  const diffMs = now.getTime() - d.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHr / 24);

  if (diffSec < 60) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatDate(date);
}

function getAuthorName(user?: User | null) {
  if (!user) return "Anonymous";
  return [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email || "Anonymous";
}

function getAuthorInitials(user?: User | null) {
  if (!user) return "A";
  return ((user.firstName?.[0] || "") + (user.lastName?.[0] || "")).toUpperCase() || "A";
}

interface CommentWithUser extends Comment {
  user?: User | null;
  isDeleted?: boolean;
}

function CommentItem({
  comment,
  replies,
  promptId,
  isAuthenticated,
  currentUserId,
}: {
  comment: CommentWithUser;
  replies: CommentWithUser[];
  promptId: number;
  isAuthenticated: boolean;
  currentUserId?: string;
}) {
  const { toast } = useToast();
  const [showReplyForm, setShowReplyForm] = useState(false);
  const [replyContent, setReplyContent] = useState("");

  const replyMutation = useMutation({
    mutationFn: async (content: string) => {
      await apiRequest("POST", `/api/prompts/${promptId}/comments`, {
        content,
        parentId: comment.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/prompts", promptId, "comments"] });
      setReplyContent("");
      setShowReplyForm(false);
      toast({ description: "Reply posted" });
    },
    onError: () => {
      toast({ description: "Failed to post reply", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/comments/${comment.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/prompts", promptId, "comments"] });
      toast({ description: "Comment deleted" });
    },
  });

  const authorName = getAuthorName(comment.user);
  const authorInitials = getAuthorInitials(comment.user);

  if (comment.isDeleted) {
    return (
      <div data-testid={`comment-${comment.id}`}>
        <div className="flex gap-3">
          <Avatar className="w-8 h-8">
            <AvatarFallback className="text-xs">?</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <span className="text-xs text-muted-foreground" data-testid={`text-comment-time-${comment.id}`}>
              {formatRelativeTime(comment.createdAt)}
            </span>
            <p className="text-sm mt-1 italic text-muted-foreground" data-testid={`text-comment-content-${comment.id}`}>
              [deleted]
            </p>

            {replies.length > 0 && (
              <div className="mt-3 space-y-3 pl-2 border-l-2 border-border">
                {replies.map((reply) => (
                  <CommentItem
                    key={reply.id}
                    comment={reply}
                    replies={[]}
                    promptId={promptId}
                    isAuthenticated={isAuthenticated}
                    currentUserId={currentUserId}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-testid={`comment-${comment.id}`}>
      <div className="flex gap-3">
        <Link href={`/u/${comment.userId}`}>
          <Avatar className="w-8 h-8 cursor-pointer">
            <AvatarImage src={comment.user?.profileImageUrl || undefined} alt={authorName} />
            <AvatarFallback className="text-xs">{authorInitials}</AvatarFallback>
          </Avatar>
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Link href={`/u/${comment.userId}`}>
              <span className="text-sm font-medium cursor-pointer" data-testid={`text-comment-author-${comment.id}`}>
                {authorName}
              </span>
            </Link>
            <span className="text-xs text-muted-foreground" data-testid={`text-comment-time-${comment.id}`}>
              {formatRelativeTime(comment.createdAt)}
            </span>
          </div>
          <p className="text-sm mt-1" data-testid={`text-comment-content-${comment.id}`}>
            {comment.content}
          </p>
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            {isAuthenticated && !comment.parentId && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowReplyForm(!showReplyForm)}
                data-testid={`button-reply-${comment.id}`}
              >
                <Reply className="w-3.5 h-3.5 mr-1" />
                Reply
              </Button>
            )}
            {currentUserId === comment.userId && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => deleteMutation.mutate()}
                disabled={deleteMutation.isPending}
                data-testid={`button-delete-comment-${comment.id}`}
              >
                Delete
              </Button>
            )}
          </div>

          {showReplyForm && (
            <div className="mt-2 space-y-2">
              <Textarea
                placeholder="Write a reply..."
                value={replyContent}
                onChange={(e) => setReplyContent(e.target.value)}
                className="text-sm min-h-[80px]"
                data-testid={`input-reply-${comment.id}`}
              />
              <div className="flex gap-2 flex-wrap">
                <Button
                  size="sm"
                  onClick={() => replyMutation.mutate(replyContent)}
                  disabled={!replyContent.trim() || replyMutation.isPending}
                  data-testid={`button-submit-reply-${comment.id}`}
                >
                  {replyMutation.isPending ? "Posting..." : "Reply"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setShowReplyForm(false);
                    setReplyContent("");
                  }}
                  data-testid={`button-cancel-reply-${comment.id}`}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {replies.length > 0 && (
            <div className="mt-3 space-y-3 pl-2 border-l-2 border-border">
              {replies.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  replies={[]}
                  promptId={promptId}
                  isAuthenticated={isAuthenticated}
                  currentUserId={currentUserId}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-6">
      <div className="flex flex-col lg:flex-row gap-8">
        <div className="flex-1 min-w-0 space-y-6">
          <div className="space-y-3">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <Skeleton className="h-[200px] w-full" />
          <div className="flex gap-2 flex-wrap">
            <Skeleton className="h-9 w-20" />
            <Skeleton className="h-9 w-20" />
            <Skeleton className="h-9 w-20" />
          </div>
        </div>
        <div className="w-full lg:w-80 space-y-4">
          <Skeleton className="h-[200px] w-full" />
        </div>
      </div>
    </div>
  );
}

export default function DetailPage() {
  const params = useParams<{ id: string }>();
  const promptId = parseInt(params.id || "0");
  const { toast } = useToast();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [contentExpanded, setContentExpanded] = useState(false);
  const [commentContent, setCommentContent] = useState("");
  const [copySuccess, setCopySuccess] = useState(false);

  const { data: prompt, isLoading: promptLoading } = useQuery<Prompt>({
    queryKey: ["/api/prompts", promptId],
  });

  const { data: author } = useQuery<User>({
    queryKey: ["/api/users", prompt?.userId],
    enabled: !!prompt?.userId,
  });

  const { data: authorPrompts } = useQuery<Prompt[]>({
    queryKey: ["/api/users", prompt?.userId, "prompts"],
    enabled: !!prompt?.userId,
  });

  const { data: commentsData } = useQuery<CommentWithUser[]>({
    queryKey: ["/api/prompts", promptId, "comments"],
    enabled: !!promptId,
  });

  const { data: starredData } = useQuery<{ starred: boolean }>({
    queryKey: ["/api/prompts", promptId, "starred"],
    enabled: !!promptId && isAuthenticated,
  });

  const isStarred = starredData?.starred || false;

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      window.location.href = `/api/login?returnTo=/p/${promptId}`;
    }
  }, [authLoading, isAuthenticated, promptId]);

  useEffect(() => {
    if (promptId) {
      apiRequest("POST", `/api/prompts/${promptId}/track`, { event: "view" }).catch(() => {});
    }
  }, [promptId]);

  const starMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/prompts/${promptId}/star`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/prompts", promptId] });
      queryClient.invalidateQueries({ queryKey: ["/api/prompts", promptId, "starred"] });
    },
    onError: () => {
      toast({ description: "Log in to star prompts", variant: "destructive" });
    },
  });

  const commentMutation = useMutation({
    mutationFn: async (content: string) => {
      await apiRequest("POST", `/api/prompts/${promptId}/comments`, { content });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/prompts", promptId, "comments"] });
      setCommentContent("");
      toast({ description: "Comment posted" });
    },
    onError: () => {
      toast({ description: "Failed to post comment", variant: "destructive" });
    },
  });

  const handleCopy = async () => {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt.content);
      await apiRequest("POST", `/api/prompts/${promptId}/track`, { event: "copy" });
      queryClient.invalidateQueries({ queryKey: ["/api/prompts", promptId] });
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
      toast({ description: "Copied to clipboard" });
    } catch {
      toast({ description: "Failed to copy", variant: "destructive" });
    }
  };

  const handleDownload = async () => {
    if (!prompt) return;
    const ext = prompt.content.includes("#") || prompt.content.includes("**") ? "md" : "txt";
    const blob = new Blob([prompt.content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${prompt.slug}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    await apiRequest("POST", `/api/prompts/${promptId}/track`, { event: "download" });
    queryClient.invalidateQueries({ queryKey: ["/api/prompts", promptId] });
  };

  const handleShare = async () => {
    if (!prompt) return;
    const url = `${window.location.origin}/p/${prompt.id}`;
    try {
      await navigator.clipboard.writeText(url);
      await apiRequest("POST", `/api/prompts/${promptId}/track`, { event: "share" });
      queryClient.invalidateQueries({ queryKey: ["/api/prompts", promptId] });
      toast({ description: "Link copied to clipboard" });
    } catch {
      toast({ description: "Failed to copy link", variant: "destructive" });
    }
  };

  const handleShareTwitter = () => {
    if (!prompt) return;
    const url = `${window.location.origin}/p/${prompt.id}`;
    const text = `Check out "${prompt.title}" on Agora`;
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
      "_blank"
    );
  };

  if (promptLoading || authLoading) return <DetailSkeleton />;

  if (!prompt) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-6 text-center">
        <h1 className="text-2xl font-bold" data-testid="text-not-found">Prompt not found</h1>
        <p className="text-muted-foreground mt-2">This prompt may have been removed or doesn't exist.</p>
        <Link href="/">
          <Button className="mt-4" data-testid="button-go-home">Go Home</Button>
        </Link>
      </div>
    );
  }

  const typeLabel = prompt.type === "persona" ? "Agent Persona" : prompt.type === "rules" ? "Rules" : "Prompt";
  const typeColor =
    prompt.type === "persona"
      ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
      : prompt.type === "rules"
      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
      : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300";

  const authorName = getAuthorName(author);
  const authorInitials = getAuthorInitials(author);
  const isLongContent = prompt.content.length > CONTENT_COLLAPSE_THRESHOLD;
  const displayContent =
    isLongContent && !contentExpanded
      ? prompt.content.slice(0, CONTENT_COLLAPSE_THRESHOLD) + "..."
      : prompt.content;

  const otherPrompts = (authorPrompts || []).filter((p) => p.id !== prompt.id && p.status === "published").slice(0, 5);

  const topLevelComments = (commentsData || []).filter((c) => !c.parentId);
  const repliesByParent: Record<number, CommentWithUser[]> = {};
  (commentsData || []).forEach((c) => {
    if (c.parentId) {
      if (!repliesByParent[c.parentId]) repliesByParent[c.parentId] = [];
      repliesByParent[c.parentId].push(c);
    }
  });

  return (
    <div className="mx-auto max-w-6xl px-6 py-6">
      <div className="flex flex-col lg:flex-row gap-8">
        <div className="flex-1 min-w-0 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge
                variant="outline"
                className={`text-xs ${typeColor} no-default-hover-elevate no-default-active-elevate`}
                data-testid="badge-detail-type"
              >
                {typeLabel}
              </Badge>
              {prompt.status === "draft" && (
                <Badge variant="secondary" className="text-xs no-default-hover-elevate no-default-active-elevate" data-testid="badge-draft">
                  Draft
                </Badge>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight" data-testid="text-page-title">
              {prompt.title}
            </h1>

            {prompt.description && (
              <p className="text-muted-foreground" data-testid="text-description">
                {prompt.description}
              </p>
            )}

            <div className="flex items-center gap-3 flex-wrap">
              <Link href={`/u/${prompt.userId}`}>
                <div className="flex items-center gap-2 cursor-pointer">
                  <Avatar className="w-6 h-6">
                    <AvatarImage src={author?.profileImageUrl || undefined} alt={authorName} />
                    <AvatarFallback className="text-[10px]">{authorInitials}</AvatarFallback>
                  </Avatar>
                  <span className="text-sm font-medium" data-testid="text-author-name">
                    {authorName}
                  </span>
                </div>
              </Link>
              <Separator orientation="vertical" className="h-4" />
              <span className="text-xs text-muted-foreground flex items-center gap-1" data-testid="text-published-date">
                <Clock className="w-3 h-3" />
                {prompt.publishedAt ? formatDate(prompt.publishedAt) : formatDate(prompt.createdAt)}
              </span>
            </div>

            {prompt.tags && prompt.tags.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {prompt.tags.map((tag) => (
                  <Link key={tag} href={`/explore?tag=${encodeURIComponent(tag)}`}>
                    <Badge
                      variant="secondary"
                      className="text-xs cursor-pointer"
                      data-testid={`badge-tag-${tag}`}
                    >
                      {tag}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Card className="p-4" data-testid="card-content-viewer">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Content
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleCopy}
                data-testid="button-copy-inline"
              >
                {copySuccess ? (
                  <>
                    <Check className="w-3.5 h-3.5 mr-1" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 mr-1" />
                    Copy
                  </>
                )}
              </Button>
            </div>
            <pre className="font-mono text-sm whitespace-pre-wrap break-words max-h-[600px] overflow-y-auto" data-testid="text-content">
              {displayContent}
            </pre>
            {isLongContent && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setContentExpanded(!contentExpanded)}
                className="mt-2 w-full"
                data-testid="button-toggle-content"
              >
                {contentExpanded ? (
                  <>
                    <ChevronUp className="w-4 h-4 mr-1" />
                    Show less
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4 mr-1" />
                    Show more
                  </>
                )}
              </Button>
            )}
          </Card>

          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <Button onClick={handleCopy} variant="outline" data-testid="button-copy">
                {copySuccess ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
                {copySuccess ? "Copied" : "Copy"}
              </Button>
              <Button onClick={handleDownload} variant="outline" data-testid="button-download">
                <Download className="w-4 h-4 mr-1.5" />
                Download
              </Button>
              <Button
                onClick={() => starMutation.mutate()}
                variant="outline"
                className={`toggle-elevate ${isStarred ? "toggle-elevated" : ""}`}
                disabled={starMutation.isPending}
                data-testid="button-star"
              >
                <Star className={`w-4 h-4 mr-1.5 ${isStarred ? "fill-current" : ""}`} />
                {isStarred ? "Starred" : "Star"}
              </Button>
              <Button onClick={handleShare} variant="outline" data-testid="button-share">
                <Share2 className="w-4 h-4 mr-1.5" />
                Share
              </Button>
              <Button onClick={handleShareTwitter} variant="outline" size="icon" data-testid="button-share-twitter">
                <SiX className="w-3.5 h-3.5" />
              </Button>
              <SaveToCollectionButton promptId={prompt.id} size="default" />
            </div>
            <Button asChild variant="default" data-testid="button-run">
              <Link href={`/run?promptId=${prompt.id}`}>
                <Play className="w-4 h-4 mr-1.5" />
                Run
              </Link>
            </Button>
          </div>


          <Separator />

          <div className="space-y-4" data-testid="section-comments">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              Comments ({(commentsData || []).length})
            </h2>

            {isAuthenticated ? (
              <div className="space-y-2">
                <Textarea
                  placeholder="Share your thoughts..."
                  value={commentContent}
                  onChange={(e) => {
                    if (e.target.value.length <= 2000) setCommentContent(e.target.value);
                  }}
                  maxLength={2000}
                  className="min-h-[100px]"
                  data-testid="input-comment"
                />
                <div className="flex items-center justify-between">
                  <span className={`text-xs ${commentContent.length > 1900 ? "text-destructive" : "text-muted-foreground"}`} data-testid="text-comment-char-count">
                    {commentContent.length}/2000
                  </span>
                  <Button
                    onClick={() => commentMutation.mutate(commentContent)}
                    disabled={!commentContent.trim() || commentContent.length > 2000 || commentMutation.isPending}
                    data-testid="button-submit-comment"
                  >
                    {commentMutation.isPending ? "Posting..." : "Post Comment"}
                  </Button>
                </div>
              </div>
            ) : (
              <Card className="p-4 text-center">
                <p className="text-sm text-muted-foreground" data-testid="text-login-prompt">
                  <a href="/api/login" className="text-sm font-medium underline underline-offset-4" data-testid="link-login-comment">
                    Log in
                  </a>
                  {" "}to join the conversation.
                </p>
              </Card>
            )}

            {topLevelComments.length > 0 ? (
              <div className="space-y-4">
                {topLevelComments.map((comment) => (
                  <CommentItem
                    key={comment.id}
                    comment={comment}
                    replies={repliesByParent[comment.id] || []}
                    promptId={promptId}
                    isAuthenticated={isAuthenticated}
                    currentUserId={user?.id}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-4 text-center" data-testid="text-no-comments">
                No comments yet. Be the first to share your thoughts.
              </p>
            )}
          </div>
        </div>

        <aside className="w-full lg:w-80 space-y-4 flex-shrink-0 sticky top-6 self-start">
          <Card className="p-4" data-testid="card-author">
            <div className="flex items-center gap-3 mb-3">
              <Link href={`/u/${prompt.userId}`}>
                <Avatar className="w-10 h-10 cursor-pointer">
                  <AvatarImage src={author?.profileImageUrl || undefined} alt={authorName} />
                  <AvatarFallback>{authorInitials}</AvatarFallback>
                </Avatar>
              </Link>
              <div className="min-w-0">
                <Link href={`/u/${prompt.userId}`}>
                  <span className="text-sm font-semibold cursor-pointer" data-testid="text-sidebar-author">
                    {authorName}
                  </span>
                </Link>
                {author?.createdAt && (
                  <p className="text-xs text-muted-foreground">
                    Joined {formatDate(author.createdAt)}
                  </p>
                )}
              </div>
            </div>
            <Link href={`/u/${prompt.userId}`}>
              <Button variant="outline" className="w-full" data-testid="button-view-profile">
                <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                View Profile
              </Button>
            </Link>
          </Card>

          {otherPrompts.length > 0 && (
            <Card className="p-4" data-testid="card-more-by-author">
              <h3 className="text-sm font-semibold mb-3">
                More by {authorName}
              </h3>
              <div className="space-y-2">
                {otherPrompts.map((p) => (
                  <Link key={p.id} href={`/p/${p.id}`}>
                    <div
                      className="flex items-start gap-2 p-2 rounded-md hover-elevate active-elevate-2 cursor-pointer"
                      data-testid={`link-related-${p.id}`}
                    >
                      <Badge
                        variant="outline"
                        className={`text-[10px] flex-shrink-0 mt-0.5 no-default-hover-elevate no-default-active-elevate ${
                          p.type === "persona"
                            ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
                            : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                        }`}
                      >
                        {p.type === "persona" ? "Persona" : "Prompt"}
                      </Badge>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{p.title}</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5 flex-wrap">
                          <span className="flex items-center gap-0.5">
                            <Star className="w-3 h-3" />
                            {p.starCount}
                          </span>
                          <span className="flex items-center gap-0.5">
                            <Eye className="w-3 h-3" />
                            {p.viewCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </Card>
          )}

          <Card className="p-4" data-testid="card-stats">
            <h3 className="text-sm font-semibold mb-3">Statistics</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Star className="w-4 h-4" />
                  Stars
                </span>
                <span className="font-medium" data-testid="stat-sidebar-stars">{prompt.starCount}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Eye className="w-4 h-4" />
                  Views
                </span>
                <span className="font-medium" data-testid="stat-sidebar-views">{prompt.viewCount}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Copy className="w-4 h-4" />
                  Copies
                </span>
                <span className="font-medium" data-testid="stat-sidebar-copies">{prompt.copyCount}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Download className="w-4 h-4" />
                  Downloads
                </span>
                <span className="font-medium" data-testid="stat-sidebar-downloads">{prompt.downloadCount}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Play className="w-4 h-4" />
                  Runs
                </span>
                <span className="font-medium" data-testid="stat-sidebar-runs">{prompt.runCount}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Share2 className="w-4 h-4" />
                  Shares
                </span>
                <span className="font-medium" data-testid="stat-sidebar-shares">{prompt.shareCount}</span>
              </div>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
