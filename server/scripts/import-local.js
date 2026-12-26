import "dotenv/config";
import { runJobSources } from "../src/ingestion/run.js";
import { createLocalStagingStore } from "../src/ingestion/local-staging.js";

const logger = {
  info: (message) => console.log(message),
  warn: (message) => console.warn(message),
  error: (message) => console.error(message),
};

try {
  console.log("\nJOBBRIDGE — LOCAL JOB IMPORT");
  console.log("Importing jobs into local staging only.\n");

  const store = createLocalStagingStore();

  const result = await runJobSources({
    db: store,
    logger,
  });

  console.log("\n========== IMPORT SUMMARY ==========");
  console.log(`Jobs discovered: ${result.found}`);
  console.log(`New jobs staged: ${result.new}`);
  console.log(`Failed records:  ${result.failed}`);
  console.log("Storage: server/.jobbridge-local/staging.json");
  console.log("====================================\n");

  if (result.failed > 0) {
    process.exitCode = 1;
  }
} catch (error) {
  console.error(`Local import failed: ${error.message}`);
  process.exitCode = 1;
}
