import type { ReactNode, InputHTMLAttributes, SelectHTMLAttributes } from "react";

/** Shared presentational primitives for the app design system. */

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="tp-page-header">
      <div>
        <h1 className="tp-page-title">{title}</h1>
        {subtitle ? <p className="tp-page-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div>{actions}</div> : null}
    </header>
  );
}

export function StatCard({
  label,
  value,
  meta,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  meta?: string;
  tone?: "default" | "positive" | "negative";
}) {
  const toneClass =
    tone === "positive" ? "tp-pos" : tone === "negative" ? "tp-neg" : undefined;
  return (
    <div className="tp-stat">
      <p className="tp-stat__label">{label}</p>
      <p className={`tp-stat__value ${toneClass ?? ""}`}>{value}</p>
      {meta ? <p className="tp-stat__meta">{meta}</p> : null}
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="tp-field">
      <label className="tp-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <p className="tp-hint tp-neg" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="tp-hint">{hint}</p>
      ) : null}
    </div>
  );
}

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

export function TextField({ label, error, hint, id, ...rest }: TextFieldProps) {
  const inputId = id ?? rest.name;
  return (
    <Field label={label} htmlFor={inputId ?? ""} error={error} hint={hint}>
      <input
        id={inputId}
        className="tp-input"
        aria-invalid={error ? true : undefined}
        {...rest}
      />
    </Field>
  );
}

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  error?: string;
};

export function SelectField({
  label,
  error,
  id,
  children,
  ...rest
}: SelectFieldProps) {
  const inputId = id ?? rest.name;
  return (
    <Field label={label} htmlFor={inputId ?? ""} error={error}>
      <select
        id={inputId}
        className="tp-select"
        aria-invalid={error ? true : undefined}
        {...rest}
      >
        {children}
      </select>
    </Field>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="tp-empty">
      <p className="tp-card__title" style={{ margin: 0 }}>
        {title}
      </p>
      {description ? <p style={{ margin: 0 }}>{description}</p> : null}
      {action}
    </div>
  );
}

export function StatusScreen({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="tp-app-root tp-status-page">
      <div className="tp-card tp-status-card">
        <p className="tp-status-card__eyebrow">{eyebrow}</p>
        <h1 className="tp-status-card__title">{title}</h1>
        {description ? (
          <p className="tp-status-card__body">{description}</p>
        ) : null}
        {actions ? (
          <div className="tp-status-card__actions">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}

export function ErrorNotice({
  children,
  onRetry,
}: {
  children: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div className="tp-error" role="alert">
      <span className="tp-error__message">{children}</span>
      {onRetry ? (
        <button
          type="button"
          className="tp-btn tp-btn--ghost tp-btn--sm tp-error__retry"
          onClick={onRetry}
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="tp-notice" role="status">
      {children}
    </p>
  );
}

export function ResultBadge({ result }: { result: string }) {
  const variant =
    result === "Win"
      ? "tp-badge--win"
      : result === "Loss"
        ? "tp-badge--loss"
        : "tp-badge--neutral";
  return <span className={`tp-badge ${variant}`}>{result}</span>;
}
