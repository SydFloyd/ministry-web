import { cache } from "react";
import { getSqlClient } from "@/lib/db/client";
import { getSiteSettingsFromEnv, type SiteSettings } from "@/lib/site-config";

type SiteSettingsRow = {
  site_name: string | null;
  site_short_name: string | null;
  site_tagline: string | null;
  logo_path: string | null;
  logo_alt: string | null;
  metadata_base_url: string | null;
  contact_info_email: string | null;
  contact_developers_email: string | null;
};

function normalizeNonEmpty(value: string | null, fallback: string) {
  const normalized = value?.trim();
  return normalized && normalized.length > 0 ? normalized : fallback;
}

function normalizePublicAssetPath(value: string | null, fallback: string) {
  const normalized = normalizeNonEmpty(value, fallback);
  if (normalized.startsWith("/")) {
    return normalized;
  }

  return `/${normalized.replace(/^\/+/, "")}`;
}

function normalizeAbsoluteUrl(value: string | null, fallback: string) {
  const normalized = normalizeNonEmpty(value, fallback);

  try {
    const parsed = new URL(normalized);
    const output = parsed.toString();
    return output.endsWith("/") ? output.slice(0, -1) : output;
  } catch {
    return fallback;
  }
}

function normalizeEmail(value: string | null, fallback: string) {
  const normalized = value?.trim().toLowerCase();
  if (!normalized || !normalized.includes("@")) {
    return fallback;
  }

  return normalized;
}

export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  const envDefaults = getSiteSettingsFromEnv();
  const sql = getSqlClient();
  if (!sql) {
    return envDefaults;
  }

  try {
    const rows = await sql<SiteSettingsRow[]>`
      select
        site_name,
        site_short_name,
        site_tagline,
        logo_path,
        logo_alt,
        metadata_base_url,
        contact_info_email,
        contact_developers_email
      from site_settings
      order by updated_at desc, created_at desc
      limit 1
    `;

    const row = rows[0];
    if (!row) {
      return envDefaults;
    }

    const siteName = normalizeNonEmpty(row.site_name, envDefaults.siteName);
    const siteShortName = normalizeNonEmpty(row.site_short_name, envDefaults.siteShortName);

    return {
      siteName,
      siteShortName,
      siteTagline: normalizeNonEmpty(row.site_tagline, envDefaults.siteTagline),
      logoPath: normalizePublicAssetPath(row.logo_path, envDefaults.logoPath),
      logoAlt: normalizeNonEmpty(row.logo_alt, envDefaults.logoAlt),
      metadataBaseUrl: normalizeAbsoluteUrl(row.metadata_base_url, envDefaults.metadataBaseUrl),
      contactInfoEmail: normalizeEmail(row.contact_info_email, envDefaults.contactInfoEmail),
      contactDevelopersEmail: normalizeEmail(
        row.contact_developers_email,
        envDefaults.contactDevelopersEmail,
      ),
    };
  } catch {
    return envDefaults;
  }
});
