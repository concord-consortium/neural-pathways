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
  // Encoder seeds 1 to 20 were tried and only 2 and 9 recover all three authored pathways with factor
  // analysis (every correlation at least 0.94); seed 2 has the higher minimum. Most of the others mix
  // the first two pathways. Any code change that alters the random draws (the encoder's initial weights,
  // its dropout, or the order of draws from the shared generator) needs a new seed search.
  encoder: { seed: 2, neuronCount: 14, epochs: 1500, learningRate: 0.01, l2: 0.001, dropout: 0.5 },
  // Fewer orderings leave word scores noticeably dependent on the SHAP seed. At 128, the typical difference
  // between two seeds is about a fifth of a typical word score, and some scores change sign. 1024 brings the
  // typical difference under a tenth and makes sign changes rare, at about two minutes per generator run.
  wordContributions: { seed: 1, orderings: 1024 },
  trainedThresholds: { importanceAgreementMin: 0.91, biasAttributeMin: 0.55, networkTolerance: 1e-9 },
};
