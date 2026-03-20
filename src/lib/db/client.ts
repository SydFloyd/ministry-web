import postgres, { type Sql } from "postgres";

type GlobalSqlCache = typeof globalThis & {
  __amm_sql?: Sql;
};

export function getSqlClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return null;
  }

  const globalSql = globalThis as GlobalSqlCache;

  if (!globalSql.__amm_sql) {
    globalSql.__amm_sql = postgres(connectionString, {
      max: 1,
      ssl: process.env.DATABASE_SSL === "disable" ? undefined : "require",
      idle_timeout: 20,
      connect_timeout: 10,
    });
  }

  return globalSql.__amm_sql;
}
