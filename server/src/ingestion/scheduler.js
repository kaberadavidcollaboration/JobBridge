import { getIngestionConfig } from "./config.js";
import { syncReliefWebJobs } from "./sync-reliefweb.js";

export function startReliefWebScheduler({
  env = process.env,
  logger = console,
  runImport = syncReliefWebJobs,
  setIntervalImpl = setInterval,
  clearIntervalImpl = clearInterval,
} = {}) {
  const config = getIngestionConfig(env);
  if (!config.enabled) {
    logger.info("ReliefWeb scheduler disabled; set INGEST_ENABLED=true to enable scheduled imports.");
    if (!config.appname) {
      logger.info("ReliefWeb import skipped: RELIEFWEB_APPNAME is missing or still a placeholder.");
    }
    return async () => {};
  }
  if (!config.appname) {
    logger.warn("ReliefWeb import skipped: RELIEFWEB_APPNAME is missing or still a placeholder.");
    return async () => {};
  }

  let activeRun = null;
  const runOnce = () => {
    if (activeRun) {
      logger.info("ReliefWeb import skipped because the previous run is still in progress.");
      return activeRun;
    }

    activeRun = (async () => {
      try {
        const result = await runImport({ appname: config.appname });
        logger.info(`ReliefWeb import complete: ${result.imported} imported or updated; ${result.skipped} skipped.`);
      } catch (error) {
        logger.error(`ReliefWeb import failed: ${error.message}`);
      } finally {
        activeRun = null;
      }
    })();
    return activeRun;
  };

  logger.info(`ReliefWeb scheduler enabled; interval is ${config.intervalHours} hours.`);
  void runOnce();
  const timer = setIntervalImpl(() => void runOnce(), config.intervalMs);

  return async () => {
    clearIntervalImpl(timer);
    if (activeRun) await activeRun;
  };
}
