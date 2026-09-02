"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import type { PromptCard, SelfUser } from "@shared/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { UserAvatar } from "@/components/user-avatar";
import { useAuth } from "@/hooks/use-auth";
import { useLoginGate } from "@/hooks/use-prompt-actions";
import { useToast } from "@/hooks/use-toast";
import { plural } from "@/lib/display";
import { fitImage } from "@/lib/image";
import { apiRequest, refresh, refreshPrompts } from "@/lib/queryClient";

/** Agora has no follow graph: backing a creator means starring everything they've published. */
function StarAll({ creatorId, prompts }: { creatorId: string; prompts: PromptCard[] }) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const gate = useLoginGate();
  const { data: starred = [] } = useQuery<number[]>({ queryKey: ["/api/stars"], enabled: isAuthenticated });
  const allStarred = prompts.length > 0 && prompts.every((p) => starred.includes(p.id));
  const mutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/users/${creatorId}/stars`, { starred: !allStarred }),
    onSuccess: () => {
      refresh("/api/stars");
      return refreshPrompts();
    },
    onError: (err) => toast({ description: err.message, variant: "destructive" }),
  });
  if (prompts.length === 0) return null;
  return (
    <Button variant={allStarred ? "outline" : "default"} aria-pressed={allStarred} disabled={mutation.isPending} onClick={() => gate(() => mutation.mutate())}>
      <Star className={allStarred ? "fill-primary text-primary" : undefined} />
      {allStarred ? "All starred" : `Star all ${plural(prompts.length, "prompt")}`}
    </Button>
  );
}

function EditProfile({ user, onDone }: { user: SelfUser; onDone: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const [form, setForm] = useState({
    firstName: user.firstName ?? "",
    lastName: user.lastName ?? "",
    handle: user.handle ?? "",
    bio: user.bio ?? "",
    bannerUrl: user.bannerUrl ?? "",
  });
  // Undefined means untouched: the photo is only sent when it changes.
  const [photo, setPhoto] = useState<string | null>();
  const bind = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [name]: e.target.value }),
  });

  const save = useMutation({
    mutationFn: () => apiRequest<SelfUser>("PATCH", "/api/profile", { ...form, profileImageUrl: photo }),
    onSuccess: async (saved) => {
      await refresh("/api/auth/user", "/api/users", "/api/creators", "/api/feed", "/api/prompts");
      onDone();
      if (saved.handle !== user.handle) router.replace(`/u/${saved.handle}`);
    },
  });

  return (
    <Card className="mt-4 max-w-2xl p-5">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <h1 className="text-lg font-semibold">Edit profile</h1>
        <div className="flex items-center gap-4">
          <UserAvatar user={{ ...user, profileImageUrl: photo === undefined ? user.profileImageUrl : photo }} className="size-16 text-xl" />
          <Button asChild variant="outline" size="sm">
            <label className="cursor-pointer focus-within:ring-2 focus-within:ring-ring">
              Choose photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    setPhoto(await fitImage(file, { width: 256, height: 256, maxChars: 80_000, square: true }));
                  } catch (err) {
                    toast({ description: (err as Error).message, variant: "destructive" });
                  }
                }}
              />
            </label>
          </Button>
          {(photo ?? (photo === undefined && user.profileImageUrl)) && (
            <Button type="button" variant="ghost" size="sm" onClick={() => setPhoto(null)}>
              Remove
            </Button>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name">{(p) => <Input {...p} {...bind("firstName")} maxLength={60} autoComplete="given-name" />}</Field>
          <Field label="Last name">{(p) => <Input {...p} {...bind("lastName")} maxLength={60} autoComplete="family-name" />}</Field>
        </div>
        <Field label="Handle" hint="3 to 40 lowercase letters, digits or underscores">
          {(p) => <Input {...p} {...bind("handle")} required minLength={3} maxLength={40} autoCapitalize="none" spellCheck={false} />}
        </Field>
        <Field label="Bio" hint={`${form.bio.length}/280`}>
          {(p) => <Textarea {...p} {...bind("bio")} maxLength={280} rows={3} />}
        </Field>
        <Field label="Banner image address" hint="An https:// link to a wide image">
          {(p) => <Input {...p} {...bind("bannerUrl")} type="url" pattern="https://.*" placeholder="https://" />}
        </Field>
        {save.error && (
          <p role="alert" className="text-sm text-destructive">
            {save.error.message}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Card>
  );
}