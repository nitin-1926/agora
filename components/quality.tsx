import { Badge } from "@/components/ui/badge";
import { scoreTone } from "@/lib/display";

export function QualityBadge({ score }: { score: number | null }) {
  if (score === null) return null;
  const rounded = Math.round(score);
  return (
    <Badge tone={scoreTone(score)} aria-label={`Quality score ${rounded} out of 100`}>
      {rounded}
      <span className="font-normal">/100</span>
    </Badge>
  );
}

export function ScoreBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">{Math.round(value)}</span>
      </div>
      <div aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-foreground/70" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
    </div>
  );
}
