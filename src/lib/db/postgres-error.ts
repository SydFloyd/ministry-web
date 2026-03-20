type PostgresLikeError = {
  code?: unknown;
};

export function getPostgresErrorCode(error: unknown) {
  if (typeof error !== "object" || error === null) {
    return null;
  }

  const candidate = error as PostgresLikeError;
  return typeof candidate.code === "string" ? candidate.code : null;
}
