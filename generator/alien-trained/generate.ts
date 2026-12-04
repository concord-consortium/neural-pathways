import * as path from "path";
import { checksPassed } from "../alien/checks";
import { writeDataset } from "../alien/emit";
import { checkAppReadsDataset } from "./app-check";
import { trainedConfig } from "./config";
import { runTrainedChecks } from "./checks";
import { generateTrained } from "./pipeline";
import { formatTrainedSummary } from "./summary";
import { uploadDataset } from "./upload";

/** `--upload v2` publishes the run as version v2; without it the run is only written locally. */
function uploadVersion(args: string[]): string | undefined {
  const at = args.indexOf("--upload");
  if (at === -1) return undefined;
  const version = args[at + 1];
  if (!version || version.startsWith("--")) throw new Error("--upload needs a version, such as --upload v2");
  return version;
}

function main(): void {
  const version = uploadVersion(process.argv.slice(2));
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
