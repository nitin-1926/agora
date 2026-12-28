"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthForm, authLink } from "@/components/auth-form";
import { CodeField } from "@/components/code-field";
import { Field, Input } from "@/components/ui/input";
import { authHref } from "@/lib/navigation";
import { apiRequest } from "@/lib/queryClient";

export default function VerifyEmailPage({ returnTo, email: known }: { returnTo: string; email: string }) {
  const [email, setEmail] = useState(known);
  const [code, setCode] = useState("");

  return (
    <AuthForm
      title="Confirm your email"
      hint={known ? `We sent a code to ${known}. It works for a few minutes` : "Enter your email and the code we sent you"}
      submit="Confirm"
      onSubmit={async () => {
        const { needsPassword } = await apiRequest<{ needsPassword: boolean }>("POST", "/api/auth/verify-email", { email, code });
        window.location.assign(needsPassword ? authHref("/reset-password", { email, returnTo }) : returnTo);
      }}
      footer={
        <Link href={authHref("/register", { returnTo })} className={authLink}>
          Use a different email
        </Link>
      }
    >
      {!known && (
        <Field label="Email">
          {(p) => <Input {...p} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
      )}
      <CodeField email={email} value={code} onChange={setCode} />
    </AuthForm>
  );
}
