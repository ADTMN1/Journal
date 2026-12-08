"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoSrc } from "@/lib/assets";

// Single source of truth for the navigation. Extend here and every page's
// navbar updates.
const links = [
  { label: "Home", href: "/" },
  { label: "Markets", href: "/markets" },
  { label: "Features", href: "/features" },
];

// Desktop x-offsets for the trading nav.
const lefts = ["58rem", "67.4rem", "78.6rem"];

const arrow = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 12h16M14 6l6 6-6 6" />
  </svg>
);

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [install, setInstall] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const onInstall = async () => {
    if (install) {
      await install.prompt();
      await install.userChoice.catch(() => null);
      setInstall(null);
      setOpen(false);
      return;
    }
    window.alert("To install, use your browser menu: “Install app” or “Add to Home Screen”.");
    setOpen(false);
  };

  return (
    <>
      <Link className="logo" href="/" aria-label="Home">
        <img alt="primealfatrade" src={logoSrc} />
      </Link>

      <button
        className="burger"
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>

      <nav className={open ? "nav open" : "nav"} aria-label="Main">
        {links.map((l, i) => {
          const on = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={on ? "on" : undefined}
              aria-current={on ? "page" : undefined}
              style={{ left: lefts[i] }}
              onClick={() => setOpen(false)}
            >
              {l.label}
            </Link>
          );
        })}
        <button type="button" className="btn nav-install" onClick={onInstall}>
          Install App
        </button>
      </nav>

      <div className={open ? "nav-actions open" : "nav-actions"}>
        <Link
          className="nav-login"
          href="/sign-in?redirectTo=/dashboard"
          onClick={() => setOpen(false)}
        >
          Log in
        </Link>
        <Link
          className="btn cta"
          href="/sign-up?redirectTo=/dashboard"
          onClick={() => setOpen(false)}
        >
          Sign Up {arrow}
        </Link>
      </div>
    </>
  );
}
