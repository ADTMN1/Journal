"use client";

import { useEffect } from "react";
import Link from "next/link";
import { StatusScreen } from "@/components/ui";

/**
 * Root error boundary. Catches errors thrown while rendering any route so the
 * user sees the product design (and a way forward) instead of Next's default
 * error screen.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // The digest correlates this client-side report with server logs.
    console.error("[app] route error:", error.digest ?? error.message);
  }, [error]);

  return (
    <StatusScreen
      eyebrow="Something went wrong"
      title="This page could not be loaded"
      description="The request failed before the page finished rendering. You can try again, or return to your dashboard."
      actions={
        <>
          <button type="button" className="tp-btn tp-btn--primary" onClick={reset}>
            Try again
          </button>
          <Link href="/dashboard" className="tp-btn tp-btn--ghost">
            Back to dashboard
          </Link>
        </>
      }
    />
  );
}
