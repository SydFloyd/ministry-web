import Image from "next/image";
import Link from "next/link";
import { readSessionFromCookies } from "@/lib/auth/session";
import { SiteHeaderNav, type NavItem } from "@/components/site-header-nav";

const memberNavItems: NavItem[] = [
  { type: "link", href: "/", label: "Home" },
  {
    type: "group",
    label: "Prayer",
    items: [
      { href: "/prayer-requests", label: "Prayer Requests" },
      { href: "/prayer-circle", label: "Prayer Circle" },
      { href: "/praise", label: "Praise" },
    ],
  },
  {
    type: "group",
    label: "Fellowship",
    items: [
      { href: "/bible-trivia", label: "Bible Trivia" },
      { href: "/encouragement-wall", label: "Encouragement Wall" },
    ],
  },
  {
    type: "group",
    label: "Events",
    items: [
      { href: "/calendar", label: "Calendar" },
      { href: "/birthdays-anniversaries", label: "Birthdays & Anniversaries" },
      { href: "/upcoming-events", label: "Upcoming Events" },
    ],
  },
  { type: "link", href: "/contact", label: "Contact" },
];

export async function SiteHeader() {
  const session = await readSessionFromCookies();
  const isApprovedMember = session?.approvalStatus === "approved";
  const isAdmin = isApprovedMember && session?.role === "admin";

  const navItems: NavItem[] = isApprovedMember
    ? [
        ...memberNavItems,
        ...(isAdmin ? [{ type: "link", href: "/admin", label: "Admin" } satisfies NavItem] : []),
      ]
    : [{ type: "link", href: "/", label: "Home" }];

  const cta = session ? undefined : { href: "/sign-in", label: "Sign In" };
  const accountMenu = session
    ? {
        label: "Account",
        settingsHref: "/account",
        signOutHref: "/api/auth/signout",
      }
    : undefined;

  return (
    <header className="site-header">
      <div className="brand">
        <Link className="brand-home" href="/" aria-label="Anointed Men home">
          <Image
            className="brand-logo"
            src="/images/logo_big.png"
            alt="Anointed Men logo"
            width={64}
            height={64}
            priority
          />
          <div className="brand-text">
            <span className="brand-title">Anointed Men</span>
            <span className="brand-subtitle">Building men who stand in Christ</span>
          </div>
        </Link>
      </div>

      <SiteHeaderNav navItems={navItems} cta={cta} accountMenu={accountMenu} />
    </header>
  );
}
