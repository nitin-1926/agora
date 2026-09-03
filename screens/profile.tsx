"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Pencil, Star } from "lucide-react";
import type { Profile, PromptCard, SelfUser } from "@shared/types";
import { PromptGrid, PromptGridSkeleton } from "@/components/prompt-card";
import { EmptyState, Loaded, Page } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { useAuth } from "@/hooks/use-auth";
import { useLoginGate } from "@/hooks/use-prompt-actions";
import { useToast } from "@/hooks/use-toast";
import { displayName, formatCount, formatDate, plural } from "@/lib/display";
import { fitImage } from "@/lib/image";
import { apiRequest, refresh, refreshPrompts } from "@/lib/queryClient";

export default function ProfilePage({ id }: { id: string }) {
  const query = useQuery<Profile>({ queryKey: [`/api/users/${id}`] });
  return <Loaded query={query} skeleton={<Skeleton className="h-64 w-full" />}>{(profile) => <ProfileView profile={profile} />}</Loaded>;
}

function ProfileView({ profile }: { profile: Profile }) {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const prompts = useQuery<PromptCard[]>({ queryKey: [`/api/users/${profile.id}/prompts`] });
  const isOwner = user?.id === profile.id;

  return (
    <>
      {profile.bannerUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- any https address the creator picked
        <img src={profile.bannerUrl} alt="" referrerPolicy="no-referrer" className="h-44 w-full bg-stone object-cover sm:h-56" />
      ) : (
        <div aria-hidden className="inscription h-28 select-none px-4 pt-3 text-sm sm:h-32 sm:px-6 sm:pt-7">
          {`${profile.bio || displayName(profile)} `.repeat(30).slice(0, 1200)}
        </div>
      )}
      <Page className="pt-0">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <UserAvatar user={profile} className="-mt-10 size-24 border-4 border-background text-3xl" />
          <div className="pt-4">
            {isOwner ? (
              !editing && (
                <Button variant="outline" onClick={() => setEditing(true)}>
                  <Pencil />
                  Edit profile
                </Button>
              )
            ) : (
              <StarAll creatorId={profile.id} prompts={prompts.data ?? []} />
            )}
          </div>
        </div>

        {editing && user ? (
          <EditProfile user={user} onDone={() => setEditing(false)} />
        ) : (
          <>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight">{displayName(profile)}</h1>
            <p className="text-sm text-muted-foreground">
              {profile.handle && `@${profile.handle} · `}Joined {formatDate(profile.createdAt)}
            </p>
            {profile.bio && <p className="mt-3 max-w-2xl whitespace-pre-line text-pretty">{profile.bio}</p>}
          </>
        )}

        <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
          {(
            [
              ["Prompts", profile.promptCount],
              ["Stars", profile.totalStars],
              ["Stargazers", profile.stargazers],
              ["Forks", profile.totalForks],
              ["Runs", profile.totalRuns],
              ["Copies", profile.totalCopies],
              ["Views", profile.totalViews],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-lg font-medium tabular-nums">{formatCount(value)}</dd>
            </div>
          ))}
        </dl>

        <h2 className="mb-4 mt-10 text-lg font-semibold">Published prompts</h2>
        <Loaded query={prompts} skeleton={<PromptGridSkeleton count={3} />}>
          {(published) =>
            published.length ? (
              <PromptGrid prompts={published} />
            ) : (
              <EmptyState title="Nothing published yet">{isOwner ? "Prompts you publish are listed here." : undefined}</EmptyState>
            )
          }
        </Loaded>
      </Page>
    </>
  );
}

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
