import * as fs from "fs";
import * as path from "path";
import { createAlienDataset } from "../../src/core/datasets/alien3-dataset";
import { forward, predictedClass } from "../../src/core/network/forward";
import { CheckResult } from "../alien/checks";

const LIMIT = 1e-9;

interface WrittenReview {
  id: string;
  text: string;
  classification: number;
  classification_probability: number;
}

/**
 * Reads the dataset back from the files the generator wrote and runs the app's own code on them: its
 * network's forward pass must give every recorded classification, probability and activation, and the
 * app's alien dataset loader must accept the index. The trained dataset is published to S3 and the app
 * never regenerates it, so this is the last point where a mismatch between the files and the app can
 * be caught before the files are published.
 */
export function checkAppReadsDataset(dir: string): CheckResult {
  const name = "app-reads-the-files";
  const readJson = (file: string) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
  const index = readJson("index.json");
  const reviews: WrittenReview[] = index.reviews;
  const network = index.metadata.network;
  const byId = new Map(reviews.map(review => [review.id, review]));

  let classificationsDiffer = 0;
  let logOddsGap = 0;
  for (const review of reviews) {
    const result = forward(network, review.text);
    if (predictedClass(result) !== review.classification) classificationsDiffer++;
    const [wait, approach] = result.layers[1];
    const probability = review.classification_probability;
    logOddsGap = Math.max(logOddsGap, Math.abs(approach - wait - Math.log(probability / (1 - probability))));
  }

  let activationGap = 0;
  let activationsRead = 0;
  for (const file of fs.readdirSync(path.join(dir, "activations")).sort()) {
    for (const recorded of readJson(path.join("activations", file)).reviews) {
      const review = byId.get(recorded.id);
      const first = review ? forward(network, review.text).layers[0] : [];
      if (!review || first.length !== recorded.activations.length) {
        activationGap = Infinity;
        continue;
      }
      activationsRead++;
      first.forEach((value, unit) => {
        activationGap = Math.max(activationGap, Math.abs(value - recorded.activations[unit]));
      });
    }
  }

  let loaderError: string | undefined;
  try {
    createAlienDataset({ id: "check", label: "check", baseUrl: "" })
      .resolveAttributes({ ...index, items: index.reviews });
  } catch (error) {
    loaderError = error instanceof Error ? error.message : String(error);
  }

  const passed = classificationsDiffer === 0 && logOddsGap <= LIMIT && activationGap <= LIMIT
    && activationsRead === reviews.length && loaderError === undefined;
  const detail = `${classificationsDiffer} of ${reviews.length} classifications differ from the app's forward pass; `
    + `largest log-odds gap ${logOddsGap.toExponential(2)}, largest activation gap `
    + `${activationGap.toExponential(2)} over ${activationsRead} conversations (limit ${LIMIT.toExponential(2)}); `
    + (loaderError === undefined ? "the app's loader accepts the index" : `the app's loader fails: ${loaderError}`);
  return { name, passed, detail };
}
