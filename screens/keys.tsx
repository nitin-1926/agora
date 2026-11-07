"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { PROVIDERS, PROVIDER_IDS, type ProviderId } from "@shared/providers";
import type { SavedKey } from "@shared/types";
import { Confirm } from "@/components/confirm";
import { Loaded, Page, PageTitle, RowsSkeleton } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { timeAgo } from "@/lib/display";
import { apiRequest, getQueryClient } from "@/lib/queryClient";

const showKeys = (keys: SavedKey[]) => getQueryClient().setQueryData(["/api/keys"], keys);

export default function KeysPage() {
  const keys = useQuery<SavedKey[]>({ queryKey: ["/api/keys"] });

  return (
    <Page>
      <PageTitle hint="The playground runs prompts on your own account with each provider, and they bill you directly">API keys</PageTitle>
      <Loaded query={keys} skeleton={<RowsSkeleton rows={3} className="h-28" />}>
        {(saved) => (
          <ul className="max-w-2xl divide-y rounded-lg border bg-card">
            {PROVIDER_IDS.map((provider) => (
              <li key={provider} className="p-5">
                <KeyForm provider={provider} saved={saved.find((k) => k.provider === provider)} />
              </li>
            ))}
          </ul>
        )}
      </Loaded>
      <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
        Keys are encrypted before they&apos;re stored, used only for runs you start, and never shown again. If your provider
        lets you set a spending limit on a key, set one.
      </p>
    </Page>
  );
}

function KeyForm({ provider, saved }: { provider: ProviderId; saved?: SavedKey }) {
  const { label, keysUrl } = PROVIDERS[provider];
  const { toast } = useToast();
  const [key, setKey] = useState("");

  const save = useMutation({
    mutationFn: () => apiRequest<SavedKey[]>("PUT", "/api/keys", { provider, key }),
    onSuccess: (keys) => {
      showKeys(keys);
      setKey("");
      toast({ description: `${label} key saved` });
    },
  });
  const remove = useMutation({
    mutationFn: () => apiRequest<SavedKey[]>("DELETE", `/api/keys/${provider}`),
    onSuccess: (keys) => {
      showKeys(keys);
      toast({ description: `${label} key removed` });
    },
    onError: (err) => toast({ description: err.message, variant: "destructive" }),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Field
        label={`${label} key`}
        hint={
          saved
            ? `Saved ${timeAgo(saved.updatedAt)}, ends in ${saved.lastFour}. Paste a new one to replace it.`
            : undefined
        }
        error={save.error?.message}
        aside={
          <a href={keysUrl} target="_blank" rel="noreferrer" className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
            Get a key
          </a>
        }
      >
        {(p) => (
          <div className="flex gap-2">
            <Input
              {...p}
              type="password"
              autoComplete="off"
              spellCheck={false}
              maxLength={300}
              value={key}
              onChange={(e) => {
                setKey(e.target.value);
                if (save.error) save.reset();
              }}
            />
            <Button type="submit" disabled={!key.trim() || save.isPending}>
              {save.isPending ? "Checking…" : "Save"}
            </Button>
            {saved && (
              <Confirm
                title={`Remove your ${label} key?`}
                text={`You won't be able to run ${label} models in the playground until you add one again.`}
                action="Remove"
                onConfirm={() => remove.mutate()}
              >
                <Button type="button" variant="outline" disabled={remove.isPending}>
                  Remove
                </Button>
              </Confirm>
            )}
          </div>
        )}
      </Field>
    </form>
  );
}
