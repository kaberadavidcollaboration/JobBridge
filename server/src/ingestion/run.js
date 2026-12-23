import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { runEngine } from "./engine.js";
import { sources } from "./sources.js";

export async function runJobSources({
  db,
  sourceList = sources,
  logger = console,
  sleep,
  timeoutMs,
  sourceDelayMs,
} = {}) {
  const database = db || await import("./db.js");
  const configuredTimeoutMs = Number(process.env.REQUEST_TIMEOUT_MS || 15_000);
  const configuredSourceDelayMs = Number(process.env.SOURCE_DELAY_MS || 1_000);
  if (!Number.isInteger(configuredTimeoutMs) || configuredTimeoutMs < 1) {
    throw new Error("REQUEST_TIMEOUT_MS must be a positive integer.");
  }
  if (!Number.isInteger(configuredSourceDelayMs) || configuredSourceDelayMs < 0) {
    throw new Error("SOURCE_DELAY_MS must be a non-negative integer.");
  }
  const settings = {
    sources: sourceList,
    db: database,
    logger,
    ...(sleep ? { sleep } : {}),
    timeoutMs: timeoutMs ?? configuredTimeoutMs,
    sourceDelayMs: sourceDelayMs ?? configuredSourceDelayMs,
  };
  return runEngine(settings);
}

const invokedDirectly = process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (invokedDirectly) {
  try {
    const result = await runJobSources();
    if (result.failed > 0) process.exitCode = 1;
  } catch (error) {
    console.error(`Job source run failed: ${error.message}`);
    process.exitCode = 1;
  }
}
