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
    href: "/trades",
    label: "Trades",
    icon: icon(
      <>
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </>,
    ),
  },
  {
    href: "/journal",
    label: "Journal",
    icon: icon(
      <>
        <path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z" />
        <path d="M5 8h13M9 12h7M9 16h7" />
      </>,
    ),
  },
  {
    href: "/analytics",
    label: "Analytics",
    icon: icon(
      <>
        <path d="M3 3v18h18" />
        <path d="M7 14l4-5 3 3 5-7" />
      </>,
    ),
  },
  {
    href: "/goals",
    label: "Goals",
    icon: icon(
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3v3M12 18v3" />
      </>,
    ),
  },
  {
    href: "/settings",
    label: "Settings",
    icon: icon(
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 8 19.4l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 4 14a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 5.2 7.6l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 10 4.6V4a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.6 1.6 0 0 0 21 10h.1a2 2 0 1 1 0 4H21a1.6 1.6 0 0 0-1.6 1z" />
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
          <div className="tp-sidebar__name">THE PROCESS</div>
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
