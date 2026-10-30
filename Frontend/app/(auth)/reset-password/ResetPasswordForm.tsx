"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { resetPassword } from "@/lib/auth";
import {
  validatePassword,
  type FieldErrors,
  toErrorMessage,
} from "@/lib/validation";
import { Notice } from "@/components/ui";
import PasswordField from "@/components/PasswordField";

export default function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirectTo");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    FieldErrors<"password" | "confirmPassword">
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const nextErrors: FieldErrors<"password" | "confirmPassword"> = {};
    const passwordError = validatePassword(password);
    if (passwordError) nextErrors.password = passwordError;
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Confirm your new password";
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match";
    }
    setFieldErrors(nextErrors);
    setFormError(null);
    if (nextErrors.password || nextErrors.confirmPassword) return;

    setSubmitting(true);
    const result = await resetPassword(password);
    setSubmitting(false);

    if (!result.ok) {
      setFormError(toErrorMessage(result.error) ?? "Unable to update the password.");
      return;
    }
    setChanged(true);
  };

  if (changed) {
    return (
      <>
        <Notice>Your password has been updated. Sign in with your new password.</Notice>
        <button
          type="button"
          className="tp-btn tp-btn--primary tp-btn--block"
          onClick={() => {
            // The reset session is still active, but a fresh sign-in makes the
            // new password on every device explicit.
            router.push(`/sign-in${redirectTo ? `?redirectTo=${encodeURIComponent(redirectTo)}` : ""}`);
            router.refresh();
          }}
        >
          Continue to sign in
        </button>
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

      <PasswordField
        label="New password"
        name="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldErrors.password}
        required
      />

      <PasswordField
        label="Confirm new password"
        name="confirmPassword"
        autoComplete="new-password"
        placeholder="Repeat the password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        error={fieldErrors.confirmPassword}
        required
      />

      <button
        type="submit"
        className="tp-btn tp-btn--primary tp-btn--block"
        disabled={submitting}
      >
        {submitting ? "Updating…" : "Update password"}
      </button>

      <p className="tp-auth__footer">
        <Link href="/sign-in" className="tp-link">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
