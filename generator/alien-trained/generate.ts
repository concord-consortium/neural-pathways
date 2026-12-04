import * as path from "path";
import { checksPassed } from "../alien/checks";
import { writeDataset } from "../alien/emit";
import { checkAppReadsDataset } from "./app-check";
import { trainedConfig } from "./config";
import { runTrainedChecks } from "./checks";
import { generateTrained } from "./pipeline";
import { formatTrainedSummary } from "./summary";
import { checkVersionIsNew, uploadDataset, uploadVersionFromArgs } from "./upload";

function main(): void {
  const version = uploadVersionFromArgs(process.argv.slice(2));
  // Checked before the run too, so a version that exists fails in seconds rather than minutes.
  if (version) checkVersionIsNew(version);
  const config = trainedConfig;
  const run = generateTrained(config);
  const outputDir = path.resolve(__dirname, "..", "..", config.outputDir);

  writeDataset(outputDir, run.dataset);
  const checks = [...runTrainedChecks(run), checkAppReadsDataset(outputDir)];
  console.log(formatTrainedSummary(run, checks));
  console.log("");
  console.log(`wrote ${run.dataset.index.reviews.length} conversations to ${outputDir}`);
  console.log("");

  if (!checksPassed(checks)) {
    console.error(`Self-checks failed for "${config.fitName}". The dataset was written so you can inspect it, `
      + "but it should not be published in this state." + (version ? " Nothing was uploaded." : ""));
    process.exitCode = 1;
    return;
  }

  if (version) {
    const url = uploadDataset(outputDir, version);
    console.log(`uploaded to ${url}`);
    console.log("Set the trained dataset's baseUrl in src/lab/shared/datasets/alien-dataset.ts to this URL.");
  }
}

main();
