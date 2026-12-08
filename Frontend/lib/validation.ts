/**
 * Shared validation used by the auth and trade forms.
 *
 * This is a usability layer only. The authoritative validation lives on the
 * server (Supabase / Postgres constraints and route handlers), and the UI must
 * never assume that passing these checks guarantees acceptance.
 */

export type FieldErrors<T extends string> = Partial<Record<T, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

export function validateEmail(email: string): string | null {
  if (!email.trim()) return "Email address is required";
  if (!EMAIL_RE.test(email.trim())) return "Enter a valid email address";
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return "Password is required";
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  return null;
}

export interface SignInInput {
  email: string;
  password: string;
}

export function validateSignIn(input: SignInInput): FieldErrors<"email" | "password"> {
  const errors: FieldErrors<"email" | "password"> = {};
  const email = validateEmail(input.email);
  if (email) errors.email = email;
  if (!input.password) errors.password = "Password is required";
  return errors;
}

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export function validateSignUp(
  input: SignUpInput,
): FieldErrors<"name" | "email" | "password" | "confirmPassword"> {
  const errors: FieldErrors<"name" | "email" | "password" | "confirmPassword"> =
    {};

  if (!input.name.trim()) errors.name = "Full name is required";

  const email = validateEmail(input.email);
  if (email) errors.email = email;

  const password = validatePassword(input.password);
  if (password) errors.password = password;

  if (!input.confirmPassword) {
    errors.confirmPassword = "Confirm your password";
  } else if (input.password !== input.confirmPassword) {
    errors.confirmPassword = "Passwords do not match";
  }

  return errors;
}

export interface TradeInput {
  symbol: string;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
}

export function validateTrade(
  input: TradeInput,
  options: { isOpen?: boolean } = {},
): FieldErrors<"symbol" | "entryPrice" | "exitPrice" | "quantity"> {
  const errors: FieldErrors<"symbol" | "entryPrice" | "exitPrice" | "quantity"> =
    {};

  if (!input.symbol.trim()) errors.symbol = "Instrument is required";
  if (!Number.isFinite(input.entryPrice) || input.entryPrice <= 0) {
    errors.entryPrice = "Enter an entry price greater than zero";
  }
  if (!options.isOpen) {
    if (!Number.isFinite(input.exitPrice) || input.exitPrice <= 0) {
      errors.exitPrice = "Enter an exit price greater than zero";
    }
  }
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    errors.quantity = "Enter a quantity greater than zero";
  }

  return errors;
}

export function hasErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean);
}

export function safeRedirectPath(
  target: string | null,
  allowedPrefixes: string[],
  fallback = "/dashboard",
): string {
  if (!target || !target.startsWith("/") || target.startsWith("//") || target.includes("\\")) {
    return fallback;
  }
  return allowedPrefixes.some((prefix) => target === prefix || target.startsWith(`${prefix}/`))
    ? target
    : fallback;
}

/** Extract a human-readable message from unknown thrown values. */
export function toErrorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}

export { MIN_PASSWORD_LENGTH };
