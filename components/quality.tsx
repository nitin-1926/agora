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