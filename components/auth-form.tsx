"use client";

import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/queryClient";

/** The frame around every sign-in form: heading, fields, one button, and any error above it. */
export function AuthForm({
  title,
  hint,
  submit,
  onSubmit,
  renderError,
  children,
  footer,
}: {
  title: string;
  hint?: React.ReactNode;
  submit: string;
  /** Resolves once the page is about to change. */
  onSubmit: () => Promise<unknown>;
  renderError?: (error: ApiError) => React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const send = useMutation<unknown, ApiError>({ mutationFn: onSubmit });
  const busy = send.isPending || send.isSuccess;
  return (
    <div className="mx-auto w-full max-w-sm px-4 py-16 sm:py-24">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {hint && <p className="mt-1 break-words text-sm text-muted-foreground">{hint}</p>}
      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          send.mutate();
        }}
      >
        {children}
        {send.error && (
          <p role="alert" className="text-sm text-destructive">
            {renderError?.(send.error) ?? send.error.message}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "One moment…" : submit}
        </Button>
      </form>
      {footer && <div className="mt-6 text-sm text-muted-foreground">{footer}</div>}
    </div>
  );
}

export const authLink = "font-medium text-foreground underline underline-offset-4";
