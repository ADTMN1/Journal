"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { logoSrc } from "@/lib/assets";

const navLinks = [
  { label: "Home", href: "/" },
  { label: "Markets", href: "/markets" },
  { label: "Features", href: "/features" },
];

export default function Footer() {
  const pathname = usePathname();
  const [year, setYear] = useState(new Date().getFullYear());

  useEffect(() => {
    const timer = setInterval(() => {
      setYear(new Date().getFullYear());
    }, 365 * 24 * 60 * 60 * 1000 - new Date().getMilliseconds());
    return () => clearInterval(timer);
  }, [year]);

  return (
    <footer className="footer">
      <div className="footer__container">
        <div className="footer__brand">
          <a className="footer__logo" href="/" aria-label="Home">
            <img alt="primealfatrade" src={logoSrc} />
          </a>
          <p className="footer__description">
            Trade crypto, stocks, and forex in one place.
          </p>
        </div>

        <nav className="footer__navs">
          {navLinks.map((l) => {
            const isHome = l.href === "/";
            const on = isHome ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <a
                key={l.href}
                href={l.href}
                className={on ? "footer__nav-item--active" : "footer__nav-item"}
                aria-current={on ? "page" : undefined}
              >
                {l.label}
              </a>
            );
          })}
        </nav>
      </div>

      <div className="footer__bottom">
        <p className="footer__copyright">
          © {year} TradeHub. All rights reserved.
        </p>
      </div>
    </footer>
  );
}