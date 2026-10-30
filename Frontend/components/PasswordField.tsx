"use client";

import { useId, useState } from "react";
import type { InputHTMLAttributes } from "react";
import { Field } from "@/components/ui";

type PasswordFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
};

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
      <circle cx="12" cy="12" r="3" />
      {off ? <path d="M3 3l18 18" /> : null}
    </svg>
  );
}

export default function PasswordField({
  label,
  error,
  id,
  ...rest
}: PasswordFieldProps) {
  const generatedId = useId();
  const inputId = id ?? rest.name ?? generatedId;
  const [visible, setVisible] = useState(false);

  return (
    <Field label={label} htmlFor={inputId} error={error}>
      <div className="tp-input-row">
        <input
          id={inputId}
          type={visible ? "text" : "password"}
          className="tp-input"
          aria-invalid={error ? true : undefined}
          {...rest}
        />
        <button
          type="button"
          className="tp-icon-btn"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          <EyeIcon off={visible} />
        </button>
      </div>
    </Field>
  );
}
