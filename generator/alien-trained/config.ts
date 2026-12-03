import { threePathwayConfig } from "../alien-config";
import { TrainedAlienConfig } from "./config-types";

// The constructed network fitting doesn't apply: this generator trains its own network.
const { network: _constructedNetwork, ...world } = threePathwayConfig;

export const trainedConfig: TrainedAlienConfig = {
  ...world,
  fitName: "alien-fa-3-trained",
  outputDir: "data/alien-data-3-trained",
  reviewSetDescription:
    "Alien conversations with observer field notes, scored by a model trained on the conversations",
  pathwayScore: "average",
  encoder: { seed: 2, neuronCount: 14, epochs: 1500, learningRate: 0.01, l2: 0.001, dropout: 0.5 },
  wordContributions: { seed: 1, orderings: 64 },
  trainedThresholds: { importanceAgreementMin: 0.85, biasAttributeMin: 0.55, networkTolerance: 1e-9 },
};
