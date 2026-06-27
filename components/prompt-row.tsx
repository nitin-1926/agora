import Link from "next/link";
import type { PromptCard } from "@shared/types";
import { QualityBadge } from "@/components/quality";
import { Badge } from "@/components/ui/badge";
import { plural, typeLabel } from "@/lib/display";

/** One prompt as a line in a list, with optional buttons on the right. */
export function PromptRow({ prompt, children }: { prompt: PromptCard; children?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <Link href={`/p/${prompt.id}`} className="block truncate font-medium underline-offset-4 hover:underline">
          {prompt.title}
        </Link>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          {typeLabel(prompt.type)}
          {prompt.status === "published" && ` · ${plural(prompt.starCount, "star")} · ${plural(prompt.viewCount, "view")}`}
        </p>
      </div>
      {prompt.status === "draft" ? <Badge tone="warn">Draft</Badge> : <QualityBadge score={prompt.qualityScore} />}
      {children && <div className="flex shrink-0">{children}</div>}
    </li>
  );
}
