import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import postgres from "postgres";

function readEnvFileValue(filePath, key) {
  if (!fs.existsSync(filePath)) {
    return null;
  }

  const content = fs.readFileSync(filePath, "utf8");
  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    if (!trimmed.startsWith(`${key}=`)) {
      continue;
    }

    const rawValue = trimmed.slice(key.length + 1).trim();
    return rawValue.replace(/^"(.*)"$/, "$1");
  }

  return null;
}

function normalizeNonEmpty(value, fallback) {
  const normalized = (value ?? "").trim();
  return normalized.length > 0 ? normalized : fallback;
}

function normalizePublicAssetPath(value) {
  const normalized = value.trim();
  if (!normalized.startsWith("/")) {
    return `/${normalized.replace(/^\/+/, "")}`;
  }

  return normalized;
}

function normalizeEmail(value) {
  const normalized = value.trim().toLowerCase();
  if (!normalized.includes("@")) {
    return null;
  }

  return normalized;
}

function normalizeMetadataBaseUrl(value) {
  try {
    const parsed = new URL(value.trim());
    const normalized = parsed.toString();
    return normalized.endsWith("/") ? normalized.slice(0, -1) : normalized;
  } catch {
    return null;
  }
}

function resolveSetting(envValue, filePath, key, fallback) {
  return normalizeNonEmpty(envValue ?? readEnvFileValue(filePath, key), fallback);
}

function resolveRawSetting(envValue, filePath, key) {
  const normalized = (envValue ?? readEnvFileValue(filePath, key) ?? "").trim();
  return normalized.length > 0 ? normalized : null;
}

function printHelp() {
  console.log(
    [
      "Sync site branding/contact settings from env into the site_settings table.",
      "",
      "Usage:",
      "  npm run site:sync-settings",
      "",
      "Reads values from process env, then .env.local fallback.",
      "Required DB vars: DATABASE_URL (+ optional DATABASE_SSL).",
    ].join("\n"),
  );
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }

  const envLocalPath = path.join(process.cwd(), ".env.local");
  const databaseUrl = process.env.DATABASE_URL ?? readEnvFileValue(envLocalPath, "DATABASE_URL");
  const databaseSsl = process.env.DATABASE_SSL ?? readEnvFileValue(envLocalPath, "DATABASE_SSL");

  if (!databaseUrl) {
    console.error(
      "DATABASE_URL is missing. Set it in your environment or .env.local before running this command.",
    );
    process.exit(1);
  }

  const requiredBrandingKeys = [
    "NEXT_PUBLIC_SITE_NAME",
    "NEXT_PUBLIC_SITE_METADATA_BASE_URL",
    "SITE_CONTACT_INFO_EMAIL",
    "SITE_CONTACT_DEVELOPERS_EMAIL",
  ];

  const missingBrandingKeys = requiredBrandingKeys.filter((key) => {
    return resolveRawSetting(process.env[key], envLocalPath, key) === null;
  });

  if (missingBrandingKeys.length > 0) {
    console.error(
      [
        "Missing required branding env vars for site settings sync:",
        ...missingBrandingKeys.map((key) => `  - ${key}`),
        "",
        "Set them in your shell or .env.local, then run `npm run site:sync-settings` again.",
      ].join("\n"),
    );
    process.exit(1);
  }

  const siteName = resolveSetting(
    process.env.NEXT_PUBLIC_SITE_NAME,
    envLocalPath,
    "NEXT_PUBLIC_SITE_NAME",
    "Ministry Site",
  );
  const siteShortName = resolveSetting(
    process.env.NEXT_PUBLIC_SITE_SHORT_NAME,
    envLocalPath,
    "NEXT_PUBLIC_SITE_SHORT_NAME",
    siteName,
  );
  const siteTagline = resolveSetting(
    process.env.NEXT_PUBLIC_SITE_TAGLINE,
    envLocalPath,
    "NEXT_PUBLIC_SITE_TAGLINE",
    "Growing in Christ together",
  );
  const logoPath = normalizePublicAssetPath(
    resolveSetting(
      process.env.NEXT_PUBLIC_SITE_LOGO_PATH,
      envLocalPath,
      "NEXT_PUBLIC_SITE_LOGO_PATH",
      "/images/logo_placeholder.svg",
    ),
  );
  const logoAlt = resolveSetting(
    process.env.NEXT_PUBLIC_SITE_LOGO_ALT,
    envLocalPath,
    "NEXT_PUBLIC_SITE_LOGO_ALT",
    `${siteShortName} logo`,
  );
  const metadataBaseRaw = resolveSetting(
    process.env.NEXT_PUBLIC_SITE_METADATA_BASE_URL,
    envLocalPath,
    "NEXT_PUBLIC_SITE_METADATA_BASE_URL",
    "",
  );
  const metadataBaseUrl = normalizeMetadataBaseUrl(metadataBaseRaw);

  const contactInfoRaw = resolveSetting(
    process.env.SITE_CONTACT_INFO_EMAIL,
    envLocalPath,
    "SITE_CONTACT_INFO_EMAIL",
    "",
  );
  const contactDevelopersRaw = resolveSetting(
    process.env.SITE_CONTACT_DEVELOPERS_EMAIL,
    envLocalPath,
    "SITE_CONTACT_DEVELOPERS_EMAIL",
    "",
  );
  const contactInfoEmail = normalizeEmail(contactInfoRaw);
  const contactDevelopersEmail = normalizeEmail(contactDevelopersRaw);

  if (!metadataBaseUrl) {
    console.error("NEXT_PUBLIC_SITE_METADATA_BASE_URL is invalid. Use a full https:// URL.");
    process.exit(1);
  }

  if (!contactInfoEmail) {
    console.error("SITE_CONTACT_INFO_EMAIL is invalid.");
    process.exit(1);
  }

  if (!contactDevelopersEmail) {
    console.error("SITE_CONTACT_DEVELOPERS_EMAIL is invalid.");
    process.exit(1);
  }

  const sql = postgres(databaseUrl, {
    ssl: databaseSsl === "disable" ? undefined : "require",
    max: 1,
  });

  try {
    await sql`
      insert into site_settings (
        singleton_key,
        site_name,
        site_short_name,
        site_tagline,
        logo_path,
        logo_alt,
        metadata_base_url,
        contact_info_email,
        contact_developers_email
      )
      values (
        true,
        ${siteName},
        ${siteShortName},
        ${siteTagline},
        ${logoPath},
        ${logoAlt},
        ${metadataBaseUrl},
        ${contactInfoEmail},
        ${contactDevelopersEmail}
      )
      on conflict (singleton_key)
      do update
      set
        site_name = excluded.site_name,
        site_short_name = excluded.site_short_name,
        site_tagline = excluded.site_tagline,
        logo_path = excluded.logo_path,
        logo_alt = excluded.logo_alt,
        metadata_base_url = excluded.metadata_base_url,
        contact_info_email = excluded.contact_info_email,
        contact_developers_email = excluded.contact_developers_email,
        updated_at = now()
    `;

    console.log(
      [
        "Site settings synced successfully:",
        `  site_name: ${siteName}`,
        `  site_short_name: ${siteShortName}`,
        `  site_tagline: ${siteTagline}`,
        `  logo_path: ${logoPath}`,
        `  metadata_base_url: ${metadataBaseUrl}`,
        `  contact_info_email: ${contactInfoEmail}`,
        `  contact_developers_email: ${contactDevelopersEmail}`,
      ].join("\n"),
    );
  } finally {
    await sql.end({ timeout: 5 });
  }
}

await main();
