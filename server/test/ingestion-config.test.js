import assert from "node:assert/strict";
import test from "node:test";
import { getIngestionConfig, getReliefWebAppname } from "../src/ingestion/config.js";
import { startReliefWebScheduler } from "../src/ingestion/scheduler.js";

test("ingestion is disabled by default and uses a six-hour interval", () => {
  assert.deepEqual(getIngestionConfig({}), {
    enabled: false,
    intervalHours: 6,
    intervalMs: 21_600_000,
    appname: null,
  });
});

test("missing and placeholder appnames are not accepted", () => {
  assert.equal(getReliefWebAppname({}), null);
  assert.equal(getReliefWebAppname({ RELIEFWEB_APPNAME: "your-approved-reliefweb-appname" }), null);
  assert.equal(getReliefWebAppname({ RELIEFWEB_APPNAME: "approved-jobbridge-prod" }), "approved-jobbridge-prod");
});

test("validates the configured interval", () => {
  assert.equal(getIngestionConfig({ INGEST_INTERVAL_HOURS: "2.5" }).intervalMs, 9_000_000);
  assert.throws(
    () => getIngestionConfig({ INGEST_INTERVAL_HOURS: "0" }),
    /INGEST_INTERVAL_HOURS must be greater than 0/,
  );
});

test("scheduler stays off by default and logs a clear disabled message", async () => {
  const messages = [];
  let runs = 0;
  const stop = startReliefWebScheduler({
    env: {},
    logger: { info: (message) => messages.push(message), warn: () => {}, error: () => {} },
    runImport: async () => { runs += 1; },
    setIntervalImpl: () => { throw new Error("must remain disabled"); },
  });

  await stop();
  assert.equal(runs, 0);
  assert.ok(messages.some((message) => /INGEST_ENABLED=true/.test(message)));
  assert.ok(messages.some((message) => /RELIEFWEB_APPNAME is missing or still a placeholder/.test(message)));
});

test("scheduler skips enabled runs without an approved appname", async () => {
  const messages = [];
  let runs = 0;
  const stop = startReliefWebScheduler({
    env: { INGEST_ENABLED: "true", RELIEFWEB_APPNAME: "your-approved-reliefweb-appname" },
    logger: { info: () => {}, warn: (message) => messages.push(message), error: () => {} },
    runImport: async () => { runs += 1; },
    setIntervalImpl: () => { throw new Error("must not schedule without appname"); },
  });

  await stop();
  assert.equal(runs, 0);
  assert.match(messages[0], /RELIEFWEB_APPNAME is missing or still a placeholder/);
});

test("scheduler imports immediately and repeats at the configured interval", async () => {
  let scheduledCallback;
  let scheduledMilliseconds;
  let runs = 0;
  const stop = startReliefWebScheduler({
    env: {
      INGEST_ENABLED: "true",
      INGEST_INTERVAL_HOURS: "2",
      RELIEFWEB_APPNAME: "approved-jobbridge",
    },
    logger: { info: () => {}, warn: () => {}, error: () => {} },
    runImport: async ({ appname }) => {
      assert.equal(appname, "approved-jobbridge");
      runs += 1;
      return { imported: 0, skipped: 0 };
    },
    setIntervalImpl: (callback, milliseconds) => {
      scheduledCallback = callback;
      scheduledMilliseconds = milliseconds;
      return "timer";
    },
    clearIntervalImpl: (timer) => assert.equal(timer, "timer"),
  });

  await stop();
  assert.equal(runs, 1);
  assert.equal(scheduledMilliseconds, 7_200_000);
  assert.equal(typeof scheduledCallback, "function");
});
