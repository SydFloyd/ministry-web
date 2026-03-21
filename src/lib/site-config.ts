export type SiteSettings = {
  siteName: string;
  siteShortName: string;
  siteTagline: string;
  logoPath: string;
  logoAlt: string;
  metadataBaseUrl: string;
  contactInfoEmail: string;
  contactDevelopersEmail: string;
};

function normalizeNonEmpty(value: string | undefined, fallback: string) {
  const normalized = value?.trim();
  return normalized && normalized.length > 0 ? normalized : fallback;
}

function normalizePublicAssetPath(value: string) {
  const normalized = value.trim();
  if (!normalized) {
    return "/images/logo_placeholder.svg";
  }

  if (normalized.startsWith("/")) {
    return normalized;
  }

  return `/${normalized.replace(/^\/+/, "")}`;
}

function normalizeAbsoluteUrl(value: string) {
  try {
    const parsed = new URL(value.trim());
    const normalized = parsed.toString();
    return normalized.endsWith("/") ? normalized.slice(0, -1) : normalized;
  } catch {
    return "https://example.org";
  }
}

function normalizeEmail(value: string) {
  const normalized = value.trim().toLowerCase();
  if (!normalized.includes("@")) {
    return "";
  }

  return normalized;
}

export function getSiteSettingsFromEnv(): SiteSettings {
  const siteName = normalizeNonEmpty(process.env.NEXT_PUBLIC_SITE_NAME, "Ministry Site");
  const siteShortName = normalizeNonEmpty(process.env.NEXT_PUBLIC_SITE_SHORT_NAME, siteName);
  const siteTagline = normalizeNonEmpty(
    process.env.NEXT_PUBLIC_SITE_TAGLINE,
    "Growing in Christ together",
  );
  const logoPath = normalizePublicAssetPath(
    normalizeNonEmpty(process.env.NEXT_PUBLIC_SITE_LOGO_PATH, "/images/logo_placeholder.svg"),
  );
  const logoAlt = normalizeNonEmpty(process.env.NEXT_PUBLIC_SITE_LOGO_ALT, `${siteShortName} logo`);
  const metadataBaseUrl = normalizeAbsoluteUrl(
    normalizeNonEmpty(process.env.NEXT_PUBLIC_SITE_METADATA_BASE_URL, "https://example.org"),
  );
  const contactInfoEmail =
    normalizeEmail(process.env.SITE_CONTACT_INFO_EMAIL ?? "") || "info@example.org";
  const contactDevelopersEmail =
    normalizeEmail(process.env.SITE_CONTACT_DEVELOPERS_EMAIL ?? "") || "support@example.org";

  return {
    siteName,
    siteShortName,
    siteTagline,
    logoPath,
    logoAlt,
    metadataBaseUrl,
    contactInfoEmail,
    contactDevelopersEmail,
  };
}
