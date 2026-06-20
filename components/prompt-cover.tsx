import { WithVariables } from "@/components/variables";
import { plainText } from "@/lib/display";
import { cn } from "@/lib/utils";

/** The uploaded cover, or else the prompt's own opening lines cut in stone. */
export function PromptCover({
  prompt,
  className,
}: {
  prompt: { coverUrl: string | null; excerpt: string };
  className?: string;
}) {
  if (prompt.coverUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- served and cached by our own route
    return <img src={prompt.coverUrl} alt="" loading="lazy" className={cn("w-full bg-stone object-cover", className)} />;
  }
  return (
    <div aria-hidden className={cn("inscription select-none px-4 pt-4 text-xs", className)}>
      <WithVariables text={plainText(prompt.excerpt)} />
    </div>
  );
}
