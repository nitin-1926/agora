"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthForm, authLink } from "@/components/auth-form";
import { CodeField } from "@/components/code-field";
import { Field, Input } from "@/components/ui/input";
import { authHref } from "@/lib/navigation";
import { apiRequest } from "@/lib/queryClient";

export default function ResetPasswordPage({ returnTo, email: known }: { returnTo: string; email: string }) {
  const [email, setEmail] = useState(known);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const footer = (
    <Link href={authHref("/login", { email, returnTo })} className={authLink}>
      Back to log in
    </Link>
  );

  if (!sent) {
    return (
      <AuthForm
        key="email"
        title="Set a new password"
        hint="We'll email you a code to prove it's you"
        submit="Send code"
        onSubmit={async () => {
          await apiRequest("POST", "/api/auth/send-code", { email });
          setSent(true);
        }}
        footer={footer}
      >
        <Field label="Email">
          {(p) => <Input {...p} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
      </AuthForm>
    );
  }
  return (
    <AuthForm
      key="code"
      title="Set a new password"
      hint={`If ${email} has an account, a code is on its way`}
      submit="Save and log in"
      onSubmit={async () => {
        await apiRequest("POST", "/api/auth/reset-password", { email, code, password });
        window.location.assign(returnTo);
      }}
      footer={footer}
    >
      <CodeField email={email} value={code} onChange={setCode} />
      <Field label="New password" hint="At least 8 characters">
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
