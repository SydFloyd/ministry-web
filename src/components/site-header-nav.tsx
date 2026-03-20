"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type LinkNavItem = {
  type: "link";
  href: string;
  label: string;
};

type GroupNavItem = {
  type: "group";
  label: string;
  items: Array<{ href: string; label: string }>;
};

export type NavItem = LinkNavItem | GroupNavItem;

type SiteHeaderNavProps = {
  navItems: NavItem[];
  cta?: {
    href: string;
    label: string;
  };
  accountMenu?: {
    label: string;
    settingsHref: string;
    signOutHref: string;
  };
};

export function SiteHeaderNav({ navItems, cta, accountMenu }: SiteHeaderNavProps) {
  const navRef = useRef<HTMLElement | null>(null);
  const [openGroupLabel, setOpenGroupLabel] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!navRef.current) {
        return;
      }

      if (event.target instanceof Node && !navRef.current.contains(event.target)) {
        setOpenGroupLabel(null);
        setIsMobileMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenGroupLabel(null);
        setIsMobileMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function closeMenus() {
    setOpenGroupLabel(null);
    setIsMobileMenuOpen(false);
  }

  function toggleMobileMenu() {
    setIsMobileMenuOpen((current) => {
      if (current) {
        setOpenGroupLabel(null);
      }

      return !current;
    });
  }

  return (
    <nav className="nav-links" aria-label="Primary" ref={navRef}>
      <button
        type="button"
        className="nav-mobile-toggle"
        aria-expanded={isMobileMenuOpen}
        aria-label="Toggle navigation menu"
        onClick={toggleMobileMenu}
      >
        <span className="sr-only">Menu</span>
        <span className={`hamburger${isMobileMenuOpen ? " is-open" : ""}`} aria-hidden="true">
          <span className="hamburger-line" />
          <span className="hamburger-line" />
          <span className="hamburger-line" />
        </span>
      </button>

      <div className={`nav-items${isMobileMenuOpen ? " is-open" : ""}`}>
        {navItems.map((item) =>
          item.type === "link" ? (
            <Link key={item.href} className="nav-link" href={item.href} onClick={closeMenus}>
              {item.label}
            </Link>
          ) : (
            <div
              className={`nav-group${openGroupLabel === item.label ? " is-open" : ""}`}
              key={item.label}
            >
              <button
                type="button"
                className="nav-group-trigger"
                aria-expanded={openGroupLabel === item.label}
                onClick={() =>
                  setOpenGroupLabel((current) =>
                    current === item.label ? null : item.label,
                  )
                }
              >
                {item.label}
              </button>
              {openGroupLabel === item.label ? (
                <div className="nav-group-menu">
                  {item.items.map((link) => (
                    <Link
                      key={link.href}
                      className="nav-group-link"
                      href={link.href}
                      onClick={closeMenus}
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          ),
        )}
        {accountMenu ? (
          <div
            className={`nav-group nav-account${openGroupLabel === accountMenu.label ? " is-open" : ""}`}
          >
            <button
              type="button"
              className="button secondary nav-group-trigger nav-account-trigger"
              aria-expanded={openGroupLabel === accountMenu.label}
              onClick={() =>
                setOpenGroupLabel((current) =>
                  current === accountMenu.label ? null : accountMenu.label,
                )
              }
            >
              {accountMenu.label}
            </button>
            {openGroupLabel === accountMenu.label ? (
              <div className="nav-group-menu">
                <Link
                  className="nav-group-link"
                  href={accountMenu.settingsHref}
                  onClick={closeMenus}
                >
                  Account Settings
                </Link>
                <Link className="nav-group-link" href={accountMenu.signOutHref} onClick={closeMenus}>
                  Sign Out
                </Link>
              </div>
            ) : null}
          </div>
        ) : cta ? (
          <Link className="button secondary" href={cta.href} onClick={closeMenus}>
            {cta.label}
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
