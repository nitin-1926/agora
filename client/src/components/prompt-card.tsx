import { Link } from "wouter";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Copy, Download, Star, Share2, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { SaveToCollectionButton } from "@/components/save-to-collection";
import type { Prompt, User } from "@shared/schema";

interface PromptCardProps {
  prompt: Prompt;
  rank?: number;
  author?: User | null;
  isStarred?: boolean;
}

export function PromptCard({ prompt, rank, author, isStarred }: PromptCardProps) {
  const { toast } = useToast();

  const typeBadgeVariant = prompt.type === "persona" ? "secondary" : "outline";
  const typeLabel = prompt.type === "persona" ? "Agent Persona" : prompt.type === "rules" ? "Rules" : "Prompt";
  const typeColor = prompt.type === "persona"
    ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
    : prompt.type === "rules"
    ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
    : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300";

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(prompt.content);
      await apiRequest("POST", `/api/prompts/${prompt.id}/track`, { event: "copy" });
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      toast({ description: "Copied to clipboard" });
    } catch {
      toast({ description: "Failed to copy", variant: "destructive" });
    }
  };

  const handleDownload = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const blob = new Blob([prompt.content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${prompt.slug}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    await apiRequest("POST", `/api/prompts/${prompt.id}/track`, { event: "download" });
    queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
  };

  const handleStar = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await apiRequest("POST", `/api/prompts/${prompt.id}/star`);
      queryClient.invalidateQueries({ queryKey: ["/api/stars"] });
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      queryClient.invalidateQueries({ queryKey: ["/api/prompts", prompt.id] });
    } catch {
      toast({ description: "Log in to star prompts", variant: "destructive" });
    }
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/p/${prompt.id}`;
    try {
      await navigator.clipboard.writeText(url);
      await apiRequest("POST", `/api/prompts/${prompt.id}/track`, { event: "share" });
      queryClient.invalidateQueries({ queryKey: ["/api/feed"] });
      toast({ description: "Link copied to clipboard" });
    } catch {
      toast({ description: "Failed to copy link", variant: "destructive" });
    }
  };

  const authorName = author
    ? [author.firstName, author.lastName].filter(Boolean).join(" ") || author.email || "Anonymous"
    : "Anonymous";

  const authorInitials = author
    ? ((author.firstName?.[0] || "") + (author.lastName?.[0] || "")).toUpperCase() || "A"
    : "A";

  return (
    <Link href={`/p/${prompt.id}`}>
      <Card
        className="hover-elevate active-elevate-2 cursor-pointer p-4 mt-[4px] mb-[4px]"
        data-testid={`card-prompt-${prompt.id}`}
      >
        <div className="flex gap-3">
          {rank !== undefined && (
            <div className="flex-shrink-0 w-8 text-right">
              <span
                className="text-lg font-bold text-muted-foreground"
                data-testid={`text-rank-${prompt.id}`}
              >
                {rank}
              </span>
            </div>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <Badge
                  variant={typeBadgeVariant}
                  className={`text-xs flex-shrink-0 ${typeColor} no-default-hover-elevate no-default-active-elevate`}
                  data-testid={`badge-type-${prompt.id}`}
                >
                  {typeLabel}
                </Badge>
                <h3
                  className="text-sm font-semibold truncate"
                  data-testid={`text-title-${prompt.id}`}
                >
                  {prompt.title}
                </h3>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0 text-xs text-muted-foreground ml-2">
                <span className="hidden sm:inline">by</span>
                <Avatar className="w-4 h-4">
                  <AvatarImage src={author?.profileImageUrl || undefined} alt={authorName} />
                  <AvatarFallback className="text-[8px]">{authorInitials}</AvatarFallback>
                </Avatar>
                <span className="hidden sm:inline max-w-[100px] truncate" data-testid={`text-author-${prompt.id}`}>
                  {authorName}
                </span>
              </div>
            </div>

            {prompt.description && (
              <p
                className="text-xs text-muted-foreground line-clamp-2 mb-2"
                data-testid={`text-description-${prompt.id}`}
              >
                {prompt.description}
              </p>
            )}

            {prompt.tags && prompt.tags.length > 0 && (
              <div className="flex items-center gap-1 flex-wrap mb-2">
                {prompt.tags.slice(0, 4).map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    className="text-[10px] no-default-hover-elevate no-default-active-elevate"
                    data-testid={`badge-tag-${prompt.id}-${tag}`}
                  >
                    {tag}
                  </Badge>
                ))}
                {prompt.tags.length > 4 && (
                  <span className="text-[10px] text-muted-foreground">+{prompt.tags.length - 4}</span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                <span className="flex items-center gap-1" data-testid={`text-stars-${prompt.id}`}>
                  <Star className="w-3 h-3" />
                  {prompt.starCount}
                </span>
                <span className="flex items-center gap-1" data-testid={`text-views-${prompt.id}`}>
                  <Eye className="w-3 h-3" />
                  {prompt.viewCount}
                </span>
              </div>

              <div className="flex items-center gap-0.5">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleCopy}
                  data-testid={`button-copy-${prompt.id}`}
                >
                  <Copy className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleDownload}
                  data-testid={`button-download-${prompt.id}`}
                >
                  <Download className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleStar}
                  className={`toggle-elevate ${isStarred ? "toggle-elevated" : ""}`}
                  data-testid={`button-star-${prompt.id}`}
                >
                  <Star className={`w-3.5 h-3.5 ${isStarred ? "fill-current" : ""}`} />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleShare}
                  data-testid={`button-share-${prompt.id}`}
                >
                  <Share2 className="w-3.5 h-3.5" />
                </Button>
                <SaveToCollectionButton promptId={prompt.id} />
              </div>
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}
