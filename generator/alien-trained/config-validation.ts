import { validateConfig } from "../alien/config-validation";
import { TrainedAlienConfig } from "./config-types";

function checkPositiveInteger(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 1) throw new Error(`${name} ${value} must be a whole number of at least 1`);
}

function checkShare(value: number, name: string): void {
  if (!(value >= 0 && value <= 1)) throw new Error(`${name} ${value} must be between 0 and 1`);
}

/**
 * The constructed generator's checks, with the trained dataset written under data/, plus the trained
 * settings. Each would otherwise fail late, as NaN word scores, or not at all: a dropout of 1 switches
 * off every neuron, so the encoder never learns from the data.
 */
export function validateTrainedConfig(config: TrainedAlienConfig): void {
  // The trained dataset is uploaded to S3 rather than served from dist/, so it is written under data/
  // (ignored by git), where the build's cleaning of dist/ can't remove it before it is uploaded.
  validateConfig(config, "data");

  const { encoder, wordContributions, trainedThresholds } = config;
  if (encoder.neuronCount !== config.activations.neuronCount) {
    throw new Error(
      `encoder.neuronCount ${encoder.neuronCount} must equal activations.neuronCount `
      + `${config.activations.neuronCount}: the emitted explained variance divides by the latter`,
    );
  }
  checkPositiveInteger(encoder.epochs, "encoder.epochs");
  checkPositiveInteger(wordContributions.orderings, "wordContributions.orderings");
  if (!(encoder.learningRate > 0)) throw new Error(`encoder.learningRate ${encoder.learningRate} must be above 0`);
  if (!(encoder.l2 >= 0)) throw new Error(`encoder.l2 ${encoder.l2} must be 0 or more`);
  if (!(encoder.dropout >= 0 && encoder.dropout < 1)) {
    throw new Error(`encoder.dropout ${encoder.dropout} must be at least 0 and below 1`);
  }
  checkShare(trainedThresholds.importanceAgreementMin, "trainedThresholds.importanceAgreementMin");
  checkShare(trainedThresholds.biasAttributeMin, "trainedThresholds.biasAttributeMin");
  if (!(trainedThresholds.networkTolerance > 0)) {
    throw new Error(`trainedThresholds.networkTolerance ${trainedThresholds.networkTolerance} must be above 0`);
  }
}
