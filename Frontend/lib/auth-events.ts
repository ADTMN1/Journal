/**
 * Cross-cutting authentication events.
 *
 * The data layer is not React-aware, so it cannot navigate. When the API
 * rejects a request with 401 it emits `unauthorized`, and the authenticated
 * shell is responsible for redirecting to sign-in exactly once.
 */

type UnauthorizedListener = () => void;

const listeners = new Set<UnauthorizedListener>();

/** Subscribe to unauthorized events. Returns an unsubscribe function. */
export function onUnauthorized(listener: UnauthorizedListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Notify listeners that the current session is no longer valid. */
export function emitUnauthorized(): void {
  for (const listener of listeners) listener();
}
