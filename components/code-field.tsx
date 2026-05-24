"use client";

import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/queryClient";

const WAIT_SECONDS = 60;

/** The emailed 6-digit code, with a way to ask for another. */
export function CodeField({ email, value, onChange }: { email: string; value: string; onChange: (code: string) => void }) {
  const [wait, setWait] = useState(WAIT_SECONDS);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  const resend = useMutation({
    mutationFn: () => apiRequest("POST", "/api/auth/send-code", { email }),
    onSuccess: () => setWait(WAIT_SECONDS),
  });

  return (
    <div>
      <Field label="6-digit code" error={resend.error?.message}>
        {(p) => (
          <Input
            {...p}
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            title="The 6 digits from the email"
            required
            autoFocus
            className="h-12 font-mono text-xl tracking-[0.5em] md:text-xl"
          />
        )}
      </Field>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-3 mt-1 tabular-nums text-muted-foreground"
        disabled={wait > 0 || resend.isPending}
        onClick={() => resend.mutate()}
      >
        {wait > 0 ? `Send another in ${wait}s` : "Send another code"}
      </Button>
    </div>
  );
}
