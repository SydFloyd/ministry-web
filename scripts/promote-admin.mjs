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

function normalizeEmail(value) {
  return value.trim().toLowerCase();
}

function printHelp() {
  console.log(
    [
      "Promote a member to approved admin by email.",
      "",
      "Usage:",
      "  npm run admin:promote -- <email>",
      "",
      "Examples:",
      "  npm run admin:promote -- leader@example.org",
    ].join("\n"),
  );
}

async function main() {
  const args = process.argv.slice(2);
  const hasHelpFlag = args.includes("--help") || args.includes("-h");
  if (hasHelpFlag || args.length === 0) {
    printHelp();
    process.exit(hasHelpFlag ? 0 : 1);
  }

  const email = normalizeEmail(args[0]);
  if (!email || !email.includes("@")) {
    console.error("Please provide a valid email address.");
    process.exit(1);
  }

  const envLocalPath = path.join(process.cwd(), ".env.local");
  const databaseUrl =
    process.env.DATABASE_URL ?? readEnvFileValue(envLocalPath, "DATABASE_URL");
  const databaseSsl = process.env.DATABASE_SSL ?? readEnvFileValue(envLocalPath, "DATABASE_SSL");

  if (!databaseUrl) {
    console.error(
      "DATABASE_URL is missing. Set it in your environment or .env.local before running this command.",
    );
    process.exit(1);
  }

  const sql = postgres(databaseUrl, {
    ssl: databaseSsl === "disable" ? undefined : "require",
    max: 1,
  });

  try {
    const rows = await sql`
      update members
      set
        role = 'admin',
        approval_status = 'approved',
        approved_at = coalesce(approved_at, now()),
        updated_at = now()
      where lower(email) = ${email}
      returning id, email, role, approval_status, approved_at
    `;

    if (rows.length === 0) {
      console.error(
        [
          `No member found for email: ${email}`,
          "Ask them to sign up first, then run this command again.",
        ].join("\n"),
      );
      process.exit(1);
    }

    const updated = rows[0];
    console.log(
      [
        "Admin promotion successful:",
        `  id: ${updated.id}`,
        `  email: ${updated.email}`,
        `  role: ${updated.role}`,
        `  approval_status: ${updated.approval_status}`,
        `  approved_at: ${updated.approved_at}`,
      ].join("\n"),
    );
    console.log("If the user is currently signed in, have them sign out and sign in again.");
  } finally {
    await sql.end({ timeout: 5 });
  }
}

await main();
