"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signUp } from "@/lib/auth";
import {
  validateSignUp,
  hasErrors,
  type FieldErrors,
} from "@/lib/validation";
import { TextField, ErrorNotice, Notice } from "@/components/ui";
import PasswordField from "@/components/PasswordField";

const ALLOWED_REDIRECT_PREFIXES = [
  "/dashboard",
  "/trades",
  "/journal",
  "/analytics",
  "/goals",
  "/settings",
];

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

type Fields = "name" | "email" | "password" | "confirmPassword";

export default function SignUpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = safeRedirect(searchParams.get("redirectTo"));

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors<Fields>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validateSignUp({
      name,
      email,
      password,
      confirmPassword,
    });
    setErrors(nextErrors);
    setFormError(null);
    if (hasErrors(nextErrors)) return;

    setSubmitting(true);
    const result = await signUp({ name, email, password });
    if (!result.ok) {
      setFormError(result.error ?? "Unable to create your account.");
      setSubmitting(false);
      return;
    }

    if (result.needsEmailConfirmation) {
      setConfirmationSent(true);
      setSubmitting(false);
      return;
    }

    router.push(redirectTo);
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {formError ? <ErrorNotice>{formError}</ErrorNotice> : null}
      {confirmationSent ? (
        <Notice>
          Check your inbox to confirm your email address, then sign in.
        </Notice>
      ) : null}

      <TextField
        label="Full name"
        name="name"
        autoComplete="name"
        placeholder="Jane Trader"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors.name}
        required
      />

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
        autoComplete="new-password"
        placeholder="At least 8 characters"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password}
        required
      />

      <PasswordField
        label="Confirm password"
        name="confirmPassword"
        autoComplete="new-password"
        placeholder="Repeat your password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        error={errors.confirmPassword}
        required
      />

      <button
        type="submit"
        className="tp-btn tp-btn--primary tp-btn--block"
        disabled={submitting}
      >
        {submitting ? "Creating account…" : "Create account"}
      </button>

      <p className="tp-auth__footer">
        Already have an account?{" "}
        <Link href="/sign-in" className="tp-link">
          Sign in
        </Link>
      </p>
    </form>
  );
}
