"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "@/lib/auth";
import { validateSignIn, hasErrors, type FieldErrors } from "@/lib/validation";
import { TextField, ErrorNotice } from "@/components/ui";
import PasswordField from "@/components/PasswordField";

const ALLOWED_REDIRECT_PREFIXES = [
  "/dashboard",
  "/trades",
  "/journal",
  "/analytics",
  "/goals",
  "/settings",
];

/** Only allow same-origin, known app paths to prevent open redirects. */
function safeRedirect(target: string | null): string {
  if (!target || !target.startsWith("/") || target.startsWith("//")) {
    return "/dashboard";
  }
  return ALLOWED_REDIRECT_PREFIXES.some(
    (prefix) => target === prefix || target.startsWith(`${prefix}/`),
  )
    ? target
    : "/dashboard";
}

export default function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = safeRedirect(searchParams.get("redirectTo"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<
    FieldErrors<"email" | "password">
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validateSignIn({ email, password });
    setErrors(nextErrors);
    setFormError(null);
    if (hasErrors(nextErrors)) return;

    setSubmitting(true);
    const result = await signIn(email, password);
    if (!result.ok) {
      setFormError(result.error ?? "Unable to sign in.");
      setSubmitting(false);
      return;
    }

    router.push(redirectTo);
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {formError ? <ErrorNotice>{formError}</ErrorNotice> : null}

      <TextField
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email}
        required
      />

      <PasswordField
        label="Password"
        name="password"
        autoComplete="current-password"
        placeholder="••••••••"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password}
        required
      />

      <button
        type="submit"
        className="tp-btn tp-btn--primary tp-btn--block"
        disabled={submitting}
      >
        {submitting ? "Signing in…" : "Sign in"}
      </button>

      <p className="tp-auth__footer tp-auth__footer--split">
        <Link href="/forgot-password" className="tp-link">
          Forgot password?
        </Link>
        <span>
          Don&apos;t have an account?{" "}
          <Link href="/sign-up" className="tp-link">
            Create one
          </Link>
        </span>
      </p>
    </form>
  );
}
