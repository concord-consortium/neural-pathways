import { AlienConfig } from "../alien/config-types";

export interface EncoderConfig {
  seed: number;
  neuronCount: number;
  epochs: number;
  learningRate: number;
  /** Penalty on every weight, encoder and decoder, not on biases. */
  l2: number;
  /** Chance that a neuron is switched off for one conversation in one epoch of training. */
  dropout: number;
}

export interface WordContributionConfig {
  seed: number;
  orderings: number;
}

export interface TrainedThresholds {
  /** Least share of conversations where importance's prediction matches the model's. */
  importanceAgreementMin: number;
  /** Least |r| between the bias attribute and its trained pathway. */
  biasAttributeMin: number;
  /** Largest gap between forward's first layer and the emitted neurons. */
  networkTolerance: number;
}

export interface TrainedAlienConfig extends AlienConfig {
  pathwayScore: "average";
  encoder: EncoderConfig;
  wordContributions: WordContributionConfig;
  trainedThresholds: TrainedThresholds;
}
