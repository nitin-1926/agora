"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthForm, authLink } from "@/components/auth-form";
import { Field, Input } from "@/components/ui/input";
import { authHref } from "@/lib/navigation";
import { apiRequest } from "@/lib/queryClient";

export default function RegisterPage({ returnTo, email: known }: { returnTo: string; email: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(known);
  const [handle, setHandle] = useState("");
  const [password, setPassword] = useState("");

  return (
    <AuthForm
      title="Create an account"
      hint="Publish, fork and star prompts, and try them on real models"
      submit="Create account"
      onSubmit={async () => {
        await apiRequest("POST", "/api/auth/register", { email, handle, password });
        router.push(authHref("/verify-email", { email, returnTo }));
      }}
      footer={
        <>
          Already have one?{" "}
          <Link href={authHref("/login", { returnTo })} className={authLink}>
            Log in
          </Link>
        </>
      }
    >
      <Field label="Email">
        {(p) => <Input {...p} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      <Field label="Handle" hint="Your name on Agora: 3 to 40 lowercase letters, digits or underscores">
        {(p) => (
          <Input
            {...p}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            minLength={3}
            maxLength={40}
            value={handle}
            onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
          />
        )}
      </Field>
      <Field label="Password" hint="At least 8 characters">
        {(p) => (
          <Input
            {...p}
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </Field>
    </AuthForm>
  );
}
