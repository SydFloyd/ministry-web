import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import postgres from "postgres";

function splitStatements(sqlText) {
  return sqlText
    .split(/;\s*(?:\r?\n|$)/g)
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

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

async function main() {
  const envLocalPath = path.join(process.cwd(), ".env.local");
  const databaseUrl =
    process.env.DATABASE_URL ?? readEnvFileValue(envLocalPath, "DATABASE_URL");
  const databaseSsl = process.env.DATABASE_SSL ?? readEnvFileValue(envLocalPath, "DATABASE_SSL");

  if (!databaseUrl) {
    console.error(
      "DATABASE_URL is missing. Set it in your environment or .env.local before running db:init.",
    );
    process.exit(1);
  }

  const sql = postgres(databaseUrl, {
    ssl: databaseSsl === "disable" ? undefined : "require",
    max: 1,
  });

  try {
    const roleCheck = await sql`
      select
        current_user,
        current_database() as database_name,
        has_schema_privilege(current_user, 'public', 'CREATE') as has_create_in_public
    `;

    const roleInfo = roleCheck[0];
    if (!roleInfo.has_create_in_public) {
      console.error(
        [
          "Current role cannot create tables in schema public.",
          `Connected as user: ${roleInfo.current_user}`,
          `Database: ${roleInfo.database_name}`,
          "Use a database owner connection string (for Neon, usually the neondb_owner role).",
        ].join("\n"),
      );
      process.exit(1);
    }

    const schemaPath = path.join(process.cwd(), "db", "schema.sql");
    const schemaSql = fs.readFileSync(schemaPath, "utf8");
    const statements = splitStatements(schemaSql);

    for (const statement of statements) {
      await sql.unsafe(statement);
    }

    const tableCheck = await sql`select to_regclass('public.members') as members_table`;
    console.log(
      [
        `Applied ${statements.length} statements from db/schema.sql`,
        `members table: ${tableCheck[0].members_table ?? "missing"}`,
      ].join("\n"),
    );
  } finally {
    await sql.end({ timeout: 5 });
  }
}

await main();
