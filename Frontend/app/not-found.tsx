import Link from "next/link";
import { StatusScreen } from "@/components/ui";

export const metadata = {
  title: "Page not found",
};

/** Branded 404 for unknown routes (replaces Next's default page). */
export default function NotFound() {
  return (
    <StatusScreen
      eyebrow="404"
      title="Page not found"
      description="The page you are looking for doesn’t exist or has moved."
      actions={
        <>
          <Link href="/" className="tp-btn tp-btn--ghost">
            Back to home
          </Link>
          <Link href="/dashboard" className="tp-btn tp-btn--primary">
            Go to dashboard
          </Link>
        </>
      }
    />
  );
}
