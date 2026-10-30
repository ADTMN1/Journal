"use client";

import { useState } from "react";
import Link from "next/link";
import { requestPasswordReset } from "@/lib/auth";
import { validateEmail, type FieldErrors, toErrorMessage } from "@/lib/validation";
import { TextField, Notice } from "@/components/ui";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<FieldErrors<"email">>({});
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: FieldErrors<"email"> = {};
    const emailError = validateEmail(email);
    if (emailError) nextErrors.email = emailError;
    setErrors(nextErrors);
    setFormError(null);
    if (nextErrors.email) return;

    setSubmitting(true);
    const result = await requestPasswordReset(email);
    setSubmitting(false);

    if (!result.ok) {
      setFormError(toErrorMessage(result.error) ?? "Unable to send the reset link.");
      return;
    }
    // Success regardless of whether the address exists — prevents enumeration.
    setSent(true);
  };

  if (sent) {
    return (
      <>
        <Notice>
          If an account exists for {email.trim()}, a password reset link is on
          its way. It expires shortly — check your inbox soon.
        </Notice>
        <p className="tp-auth__footer">
          Didn&apos;t get it?{" "}
          <button
            type="button"
            className="tp-link"
            onClick={() => {
              setSent(false);
              setFormError(null);
            }}
          >
            Send again
          </button>
        </p>
        <p className="tp-auth__footer">
          <Link href="/sign-in" className="tp-link">
            Back to sign in
          </Link>
        </p>
      </>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {formError ? (
        <p className="tp-hint tp-neg" role="alert">
          {formError}
        </p>
      ) : null}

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

      <button
        type="submit"
        className="tp-btn tp-btn--primary tp-btn--block"
        disabled={submitting}
      >
        {submitting ? "Sending…" : "Send reset link"}
      </button>

      <p className="tp-auth__footer">
        <Link href="/sign-in" className="tp-link">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
