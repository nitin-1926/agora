"use client";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { type PromptType } from "@/lib/display";
import { fitImage } from "@/lib/image";

const MAX_CONTENT = 20_000;

const PLACEHOLDERS: Record<PromptType, string> = {
  prompt: "Write a {{tone}} product update about {{feature}}.\n\nInclude:\n- what changed\n- who it helps",
  persona: "You are a senior code reviewer.\n\nYour role:\n- …\n\nWhen something is unclear, ask before assuming.",
  rules: "# Project rules\n\n## Code style\n- …\n\n## Before you finish\n- Run the tests",
};

type Errors = Partial<Record<"title" | "description" | "content", string>>;

function CoverButtons({ hasCover, onChange }: { hasCover: boolean; onChange: (cover: string | null) => void }) {
  const { toast } = useToast();
  return (
    <div className="mt-2 flex gap-2">
      <Button asChild variant="outline" size="sm" className="flex-1">
        <label className="cursor-pointer focus-within:ring-2 focus-within:ring-ring">
          <ImagePlus />
          {hasCover ? "Change cover" : "Add a cover image"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                onChange(await fitImage(file, { width: 1280, height: 720, maxChars: 480_000 }));
              } catch (err) {
                toast({ description: (err as Error).message, variant: "destructive" });
              }
            }}
          />
        </label>
      </Button>
      {hasCover && (
        <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Remove cover" onClick={() => onChange(null)}>
          <Trash2 />
        </Button>
      )}
    </div>
  );
}