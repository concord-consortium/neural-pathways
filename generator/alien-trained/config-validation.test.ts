import { trainedConfig } from "./config";
import { TrainedAlienConfig } from "./config-types";
import { validateTrainedConfig } from "./config-validation";

function withEncoder(change: Partial<TrainedAlienConfig["encoder"]>): TrainedAlienConfig {
  return { ...trainedConfig, encoder: { ...trainedConfig.encoder, ...change } };
}

describe("validateTrainedConfig", () => {
  it("accepts the shipped config", () => {
    expect(() => validateTrainedConfig(trainedConfig)).not.toThrow();
  });

  it("runs the constructed generator's checks with the output under data/", () => {
    expect(() => validateTrainedConfig({ ...trainedConfig, outputDir: "dist/alien-data-3-trained" }))
      .toThrow(/outputDir "dist\/alien-data-3-trained" is unsafe.*inside data\//);
  });

  it("refuses an encoder whose width differs from the emitted neuron count", () => {
    expect(() => validateTrainedConfig(withEncoder({ neuronCount: 15 })))
      .toThrow("encoder.neuronCount 15 must equal activations.neuronCount 14");
  });

  it.each([
    [{ epochs: 0 }, "encoder.epochs 0 must be a whole number of at least 1"],
    [{ epochs: 2.5 }, "encoder.epochs 2.5 must be a whole number of at least 1"],
    [{ learningRate: 0 }, "encoder.learningRate 0 must be above 0"],
    [{ l2: -0.1 }, "encoder.l2 -0.1 must be 0 or more"],
    [{ dropout: 1 }, "encoder.dropout 1 must be at least 0 and below 1"],
    [{ dropout: -0.5 }, "encoder.dropout -0.5 must be at least 0 and below 1"],
  ])("rejects the encoder setting %p", (change, message) => {
    expect(() => validateTrainedConfig(withEncoder(change))).toThrow(message);
  });

  it("accepts a dropout of 0 and an l2 of 0", () => {
    expect(() => validateTrainedConfig(withEncoder({ dropout: 0, l2: 0 }))).not.toThrow();
  });

  it("rejects too few SHAP orderings", () => {
    const config = { ...trainedConfig, wordContributions: { seed: 1, orderings: 0 } };
    expect(() => validateTrainedConfig(config)).toThrow("wordContributions.orderings 0 must be a whole number");
  });

  it.each([
    [{ importanceAgreementMin: 1.2 }, "trainedThresholds.importanceAgreementMin 1.2 must be between 0 and 1"],
    [{ biasAttributeMin: -0.1 }, "trainedThresholds.biasAttributeMin -0.1 must be between 0 and 1"],
    [{ networkTolerance: 0 }, "trainedThresholds.networkTolerance 0 must be above 0"],
  ])("rejects the threshold %p", (change, message) => {
    const config = { ...trainedConfig, trainedThresholds: { ...trainedConfig.trainedThresholds, ...change } };
    expect(() => validateTrainedConfig(config)).toThrow(message);
  });
});
