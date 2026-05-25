"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthForm, authLink } from "@/components/auth-form";
import { Field, Input } from "@/components/ui/input";
import { authHref } from "@/lib/navigation";
import { apiRequest } from "@/lib/queryClient";

export default function LoginPage({ returnTo, email: known }: { returnTo: string; email: string }) {
  const [email, setEmail] = useState(known);
  const [password, setPassword] = useState("");

  return (
    <AuthForm
      title="Log in"
      submit="Log in"
      onSubmit={async () => {
        await apiRequest("POST", "/api/auth/login", { email, password });
        window.location.assign(returnTo);
      }}
      renderError={(err) =>
        err.data.unverified ? (
          <>
            This email isn&apos;t confirmed yet.{" "}
            <Link href={authHref("/verify-email", { email, returnTo })} className="font-medium underline underline-offset-4">
              Enter your code
            </Link>
          </>
        ) : null
      }
      footer={
        <>
          New here?{" "}
          <Link href={authHref("/register", { returnTo })} className={authLink}>
            Create an account
          </Link>
        </>
      }
    >
      <Field label="Email">
        {(p) => <Input {...p} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      <Field
        label="Password"
        aside={
          <Link href={authHref("/reset-password", { email, returnTo })} className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
            Forgot it?
          </Link>
        }
      >
        {(p) => (
          <Input {...p} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        )}
      </Field>
    </AuthForm>
  );
}
