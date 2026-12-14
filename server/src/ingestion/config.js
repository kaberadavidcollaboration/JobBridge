export function getIngestionConfig(env = process.env) {
  const intervalValue = env.INGEST_INTERVAL_HOURS?.trim();
  const intervalHours = intervalValue ? Number(intervalValue) : 6;
  const intervalMs = intervalHours * 60 * 60 * 1000;

  if (!Number.isFinite(intervalHours) || intervalHours <= 0 ||
      !Number.isSafeInteger(intervalMs) || intervalMs > 2_147_483_647) {
    throw new Error("INGEST_INTERVAL_HOURS must be greater than 0 and no more than 596 hours.");
  }

  return {
    enabled: env.INGEST_ENABLED?.trim().toLowerCase() === "true",
    intervalHours,
    intervalMs,
  };
}
