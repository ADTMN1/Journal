import type { ReactNode } from "react";
import Link from "next/link";
import { logoSrc } from "@/lib/assets";

/**
 * Shared two-column shell for the authentication pages. The brand panel is
 * identical on sign-in/sign-up so it lives here rather than being duplicated.
 */
export default function AuthShell({
  headline,
  tagline,
  children,
}: {
  headline: string;
  tagline: string;
  children: ReactNode;
}) {
  return (
    <div className="tp-auth-root">
      <div className="tp-auth">
        <div className="tp-auth__brand">
          <Link
            href="/"
            className="tp-brand-logo"
            aria-label="primealfatrade — back to home"
          >
            <img alt="primealfatrade" src={logoSrc} />
          </Link>
          <span className="tp-brand-tag">Discipline today. Freedom tomorrow.</span>
          <span className="tp-brand-sub">
            Record your trades, track your performance and build better trading
            habits — one step at a time.
          </span>
        </div>
        <div className="tp-auth__form">
          <h1 className="tp-auth__title">{headline}</h1>
          <p className="tp-auth__subtitle">{tagline}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
