/**
 * Uniform result shape for data-access calls.
 *
 * `configured:false` means Supabase credentials are absent — the UI should
 * explain that rather than presenting fabricated data. `error` carries a
 * normalized message for any other failure. Errors are never thrown across
 * this boundary so components can render consistently.
 */
export interface DataResult<T> {
  ok: boolean;
  /**
   * The payload, or `null` when `ok` is false. Making this nullable is
   * deliberate: request failures must never be typed as a valid `T`.
   */
  data: T | null;
  configured: boolean;
  error: string | null;
}

export function ok<T>(data: T): DataResult<T> {
  return { ok: true, data, configured: true, error: null };
}

export function unconfigured<T>(data: T): DataResult<T> {
  return { ok: false, data, configured: false, error: null };
}

export function failed<T>(data: T, error: string): DataResult<T> {
  return { ok: false, data, configured: true, error };
}