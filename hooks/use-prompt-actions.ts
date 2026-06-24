import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { PromptDetail } from "@shared/types";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { loginHref } from "@/lib/navigation";
import { apiRequest } from "@/lib/queryClient";

export function track(promptId: number, event: "view" | "copy" | "download" | "share") {
  apiRequest("POST", `/api/prompts/${promptId}/track`, { event }).catch(() => {});
}

/** Runs `action` for someone logged in; sends anyone else to log in and back here. */
export function useLoginGate() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  return (action: () => void) => (isAuthenticated ? action() : router.push(loginHref(pathname)));
}

/** Copies a prompt's full text, fetching it first when only its card is loaded. */
export function useCopyPrompt(promptId: number) {
  const client = useQueryClient();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  async function copy() {
    const text = client
      .fetchQuery<PromptDetail>({ queryKey: [`/api/prompts/${promptId}`] })
      .then((prompt) => prompt.content);
    try {
      if (typeof ClipboardItem === "undefined") await navigator.clipboard.writeText(await text);
      else {
        // Safari only allows the write if it starts inside the click, before the text has arrived.
        const blob = text.then((t) => new Blob([t], { type: "text/plain" }));
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      }
      track(promptId, "copy");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ description: "Couldn't copy. Open the prompt and select the text instead.", variant: "destructive" });
    }
  }
  return { copied, copy };
}