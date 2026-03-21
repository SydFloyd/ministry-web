"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { FocusEvent } from "react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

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
  const closeTimerRef = useRef<number | null>(null);
  const [openGroupLabel, setOpenGroupLabel] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const isClientReady = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [isHoverCapablePointer, setIsHoverCapablePointer] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }

    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  });
  const pathname = usePathname() ?? "/";
  const isAccountOpen = accountMenu ? !isClientReady || openGroupLabel === accountMenu.label : false;

  function isHrefActive(href: string) {
    if (href === "/") {
      return pathname === "/";
    }

    return pathname === href || pathname.startsWith(`${href}/`);
  }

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

  useEffect(() => {
    if (typeof window.matchMedia !== "function") {
      return undefined;
    }

    const mediaQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setIsHoverCapablePointer(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", sync);
      return () => {
        mediaQuery.removeEventListener("change", sync);
      };
    }

    // iOS Safari <= 13 fallback.
    if (typeof mediaQuery.addListener === "function") {
      mediaQuery.addListener(sync);
      return () => {
        mediaQuery.removeListener(sync);
      };
    }

    return undefined;
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  function clearScheduledClose() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function closeMenus() {
    clearScheduledClose();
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

  function handleGroupMouseEnter(label: string) {
    if (!isHoverCapablePointer) {
      return;
    }

    clearScheduledClose();
    setOpenGroupLabel(label);
  }

  function handleGroupMouseLeave(label: string) {
    if (!isHoverCapablePointer) {
      return;
    }

    clearScheduledClose();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenGroupLabel((current) => (current === label ? null : current));
      closeTimerRef.current = null;
    }, 140);
  }

  function handleGroupFocus(label: string) {
    clearScheduledClose();
    setOpenGroupLabel(label);
  }

  function handleGroupBlur(label: string, event: FocusEvent<HTMLDivElement>) {
    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) {
      return;
    }

    clearScheduledClose();
    setOpenGroupLabel((current) => (current === label ? null : current));
  }

  function handleGroupTriggerClick(label: string) {
    clearScheduledClose();
    if (isHoverCapablePointer) {
      setOpenGroupLabel(label);
      return;
    }

    setOpenGroupLabel((current) => (current === label ? null : label));
  }

  return (
    <nav
      className={`nav-links${isClientReady ? " is-hydrated" : ""}`}
      aria-label="Primary"
      ref={navRef}
    >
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

      <div className={`nav-items${isClientReady ? " is-hydrated" : ""}${isMobileMenuOpen ? " is-open" : ""}`}>
        {navItems.map((item) => {
          if (item.type === "link") {
            const isActive = isHrefActive(item.href);

            return (
              <Link
                key={item.href}
                className={`nav-link${isActive ? " is-active" : ""}`}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onClick={closeMenus}
              >
                {item.label}
              </Link>
            );
          }

          const isGroupActive = item.items.some((groupLink) => isHrefActive(groupLink.href));
          const isGroupOpen = !isClientReady || openGroupLabel === item.label;

          return (
            <div
              className={`nav-group${isGroupOpen ? " is-open" : ""}${isGroupActive ? " is-current" : ""}`}
              key={item.label}
              onBlur={(event) => handleGroupBlur(item.label, event)}
              onFocus={() => handleGroupFocus(item.label)}
              onMouseEnter={() => handleGroupMouseEnter(item.label)}
              onMouseLeave={() => handleGroupMouseLeave(item.label)}
            >
              <button
                type="button"
                className={`nav-group-trigger${isGroupActive ? " is-active" : ""}`}
                aria-expanded={isGroupOpen}
                onClick={() => handleGroupTriggerClick(item.label)}
              >
                {item.label}
              </button>
              {isGroupOpen ? (
                <div className="nav-group-menu">
                  {item.items.map((link) => {
                    const isGroupLinkActive = isHrefActive(link.href);

                    return (
                      <Link
                        key={link.href}
                        className={`nav-group-link${isGroupLinkActive ? " is-active" : ""}`}
                        href={link.href}
                        aria-current={isGroupLinkActive ? "page" : undefined}
                        onClick={closeMenus}
                      >
                        {link.label}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
        {accountMenu ? (
          <div
            className={`nav-group nav-account${isAccountOpen ? " is-open" : ""}${isHrefActive(accountMenu.settingsHref) ? " is-current" : ""}`}
            onBlur={(event) => handleGroupBlur(accountMenu.label, event)}
            onFocus={() => handleGroupFocus(accountMenu.label)}
            onMouseEnter={() => handleGroupMouseEnter(accountMenu.label)}
            onMouseLeave={() => handleGroupMouseLeave(accountMenu.label)}
          >
            <button
              type="button"
              className={`button secondary nav-group-trigger nav-account-trigger${isHrefActive(accountMenu.settingsHref) ? " is-active" : ""}`}
              aria-expanded={isAccountOpen}
              onClick={() => handleGroupTriggerClick(accountMenu.label)}
            >
              {accountMenu.label}
            </button>
            {isAccountOpen ? (
              <div className="nav-group-menu">
                <Link
                  className={`nav-group-link${isHrefActive(accountMenu.settingsHref) ? " is-active" : ""}`}
                  href={accountMenu.settingsHref}
                  aria-current={isHrefActive(accountMenu.settingsHref) ? "page" : undefined}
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
          <Link className="button secondary nav-cta" href={cta.href} onClick={closeMenus}>
            {cta.label}
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
