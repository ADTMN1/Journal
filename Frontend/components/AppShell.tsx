"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "@/lib/auth";
import { onUnauthorized } from "@/lib/auth-events";
import type { AuthenticatedUser } from "@/lib/types";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

const icon = (paths: React.ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {paths}
  </svg>
);

const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: icon(
      <>
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </>,
    ),
  },
  {
    href: "/futures",
    label: "Futures",
    icon: icon(
      <>
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <line x1="3" y1="12" x2="21" y2="12" />
      </>,
    ),
  },
  {
    href: "/markets",
    label: "Markets",
    icon: icon(
      <>
        <circle cx="12" cy="5" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="12" cy="19" r="1" />
        <line x1="12" y1="5" x2="12" y2="19" />
      </>,
    ),
  },
  {
    href: "/transactions",
    label: "Transactions",
    icon: icon(
      <>
        <polyline points="4 10 10 10 10 4 16 4 16 10 20 10" />
        <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8" />
      </>,
    ),
  },
];

export default function AppShell({
  user,
  children,
}: {
  user: AuthenticatedUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const redirectingRef = useRef(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Recover from an expired/revoked session: the API client emits
  // `unauthorized` on any 401, and this handler redirects exactly once to
  // sign-in while preserving the current destination.
  useEffect(() => {
    return onUnauthorized(() => {
      if (redirectingRef.current) return;
      redirectingRef.current = true;
      const target =
        pathname && pathname !== "/sign-in" ? pathname : "/dashboard";
      router.replace(`/sign-in?redirectTo=${encodeURIComponent(target)}`);
    });
  }, [pathname, router]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    router.push("/sign-in");
    router.refresh();
  };

  const initials = (user?.name || user?.email || "T")
    .slice(0, 1)
    .toUpperCase();

  return (
    <div className="tp-app-root tp-shell">
      <aside
        className={`tp-sidebar${menuOpen ? " is-open" : ""}`}
        aria-label="Primary"
      >
        <div className="tp-sidebar__brand">
          <div className="tp-sidebar__name">PRIMEALFATRADE</div>
          <p className="tp-sidebar__tag">More than a journey. A mindset.</p>
        </div>
        <nav>
          <ul className="tp-nav">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="tp-nav__link"
                  aria-current={isActive(item.href) ? "page" : undefined}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <div className="tp-main">
        <header className="tp-topbar">
          <button
            type="button"
            className="tp-btn tp-btn--ghost tp-btn--sm tp-sidebar-toggle"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            Menu
          </button>

          <div className="tp-topbar__user">
            <span className="tp-avatar" aria-hidden="true">
              {initials}
            </span>
            <span>
              {user?.name ? user.name : user?.email ? user.email : "Guest"}
            </span>
          </div>

          <div style={{ display: "flex", gap: "8px" }}>
            <Link
              href="/settings"
              className="tp-btn tp-btn--ghost tp-btn--sm"
            >
              Profile
            </Link>
            <button
              type="button"
              className="tp-btn tp-btn--ghost tp-btn--sm"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </header>

        <main className="tp-content">{children}</main>
      </div>
    </div>
  );
}
