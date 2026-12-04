import { AttributeType } from "../../src/core/types/attributes";

export interface VocabularyWord {
  word: string;
  /** Weight per pathway; length must equal pathwayCount. */
  weights: number[];
}

export interface AttributeConfig {
  /** Usable directly as a search field name. */
  key: string;
  label: string;
  description: string;
  type: AttributeType;
  /** Which pathway this attribute tracks, or null for a decoy. */
  pathway: number | null;
  /** Requested correlation with that pathway. Ignored when pathway is null. */
  targetR: number;
  hidden: boolean;
  /**
   * Share of items taking each value, in value order. A binary attribute lists
   * two shares, [share of 0, share of 1]; group_size lists six. Shares must be
   * positive and sum to 1.
   */
  valueShares: number[];
  /** Value of the first share. 0 for binary; 1 for an attribute counted from one. */
  minValue: number;
  valueLabels?: Record<number, string>;
  /**
   * Note fragments per value, keyed by the value itself. Every value in
   * valueShares needs at least two, and fragments must be distinguishable across
   * the whole config (see checkFragmentsAreDistinguishable in config-validation.ts).
   */
  notes: Record<number, string[]>;
}

export interface ActivationConfig {
  /**
   * Width of the loading matrix. Factor analysis can only identify k factors
   * from n variables when (n - k)^2 >= n + k; validation enforces it.
   */
  neuronCount: number;
  /** Share of standardized activation variance the pathways carry; the rest is per-neuron noise. */
  explainedVarianceTotal: number;
  /**
   * Each neuron's noise variance is drawn uniformly from this range, then the
   * draws are scaled so their mean is exactly 1 - explainedVarianceTotal.
   */
  noiseVarianceRange: [number, number];
  /** The raw scaler's per-neuron mean and scale are drawn uniformly from these. */
  scalerMeanRange: [number, number];
  scalerScaleRange: [number, number];
}

/** The network fitted to a dataset's activations and classification (generator/alien/network.ts). */
export interface NetworkConfig {
  /** Seeds the network's own RNG, which sets its starting weights. */
  seed: number;
  /**
   * Hidden layer sizes. The first is the embedding, which tracks nothing; each later one tracks the
   * next authored neurons in order, so together they must hold activations.neuronCount units.
   */
  hiddenSizes: number[];
  /**
   * A tracking unit's target is this times its neuron's standardized activation. Below 1, so a
   * typical target sits inside tanh's range.
   */
  targetScale: number;
  /** The loss's weight on the tracking units' squared error. */
  activationWeight: number;
  /** The loss's weight on the cross-entropy against classification. */
  classificationWeight: number;
  /** Adam's step size. */
  learningRate: number;
  /**
   * Fitting stops at the first check where every conversation's logit for its classification beats
   * the other's by this much. The margin keeps a last-bit difference in Math.tanh between Node and a
   * browser from flipping a prediction.
   */
  margin: number;
  /** Epochs between those checks. maxEpochs must be a multiple of it. */
  checkEvery: number;
  /** Fitting stops here whatever the margins; network-reproduces-classification then fails. */
  maxEpochs: number;
}

export interface UnrecordedFactorConfig {
  /** Name used in checks and the summary. Never emitted. */
  key: string;
  /** Seeds the unrecorded factor's own RNG (see `solveOutcomes`). */
  seed: number;
  /** Share of items with the bias attribute at 1 that have the factor. */
  rateWhenBiasOn: number;
  /** Share of items with the bias attribute at 0 that have the factor. */
  rateWhenBiasOff: number;
  /** How far the factor lowers the truth score, in standard deviations of the truth pathway. */
  effect: number;
}

export interface Thresholds {
  /** How far an achieved attribute correlation may sit from its target. */
  correlationTolerance: number;
  /** Largest |r| a decoy may have with any pathway. */
  decoyMax: number;
  /** Largest |r| allowed between two different pathways. */
  pathwayOrthogonalityMax: number;
  /** Smallest -corr(target, bias attribute); below it the right answers don't carry the bias. */
  targetBiasMin: number;
  /** Largest |difference| between a probability rebuilt from the emitted importance and classification_probability. */
  importanceProbabilityTolerance: number;
  /** Most items whose classification may disagree with the sign of the importance-based prediction. */
  importanceMismatchMax: number;
  /** Smallest ratio of the unfair-wait rate among fed bias items to the overall rate. */
  unfairWaitRatioMin: number;
  /** corr(model_correct, bias attribute) must be at most minus this, or the bias is unfindable. */
  detectableBiasMin: number;
  /** Fewest conversations a vocabulary word must appear in. */
  minWordOccurrences: number;
  /** SHAP additivity tolerance. */
  shapTolerance: number;
  /** Smallest |r| between a recovered factor's scores and the authored pathway it matches. */
  faScoreRecoveryMin: number;
  /** Smallest |cosine| between a recovered loading row and the authored one. */
  faLoadingRecoveryMin: number;
  /** Smallest r between a fitted network's tracking unit and the authored neuron it tracks. */
  networkTrackingMin: number;
}

export interface AlienConfig {
  seed: number;
  conversationCount: number;
  pathwayCount: number;
  fitName: string;
  reviewSetName: string;
  reviewSetDescription: string;
  outputDir: string;

  minTurns: number;
  maxTurns: number;
  minWords: number;
  maxWords: number;
  /** How sharply a conversation's latent factors tilt its word selection. */
  tiltLambda: number;
  /**
   * What a conversation's pathway score is built from before standardizing: the sum of its words'
   * weights, or that sum divided by its word count. Defaults to "sum".
   */
  pathwayScore?: "sum" | "average";

  vocabulary: VocabularyWord[];
  /**
   * Target share of pathway-score variance, per pathway. The word-sum split is
   * only reported against these; the loading solver gives each pathway exactly
   * this share of the explained variance (see checkActivations in
   * config-validation.ts for why the shares must sum to 1).
   */
  targetVarianceShares: number[];
  activations: ActivationConfig;

  attributes: AttributeConfig[];

  /** Key of the attribute the classification is unfairly biased by. */
  biasAttributeKey: string;
  /** Pathway the truth genuinely depends on. */
  truthPathway: number;
  /**
   * An unrecorded factor the right answer depends on and the model never sees. It is common where the bias
   * attribute is on, so the model, fitted without it, learns to lean on the bias attribute's pathway.
   */
  unrecordedFactor: UnrecordedFactorConfig;
  /** Added to the truth score before it is thresholded at 0; sets the share of items that are approach. */
  targetOffset: number;
  /** Standard deviation of the noise added to the truth score, in standard deviations of the truth pathway. */
  targetNoiseSd: number;
  /**
   * Fit a network to this dataset (see NetworkConfig). Only a dataset a view draws a network for
   * sets it.
   */
  network?: NetworkConfig;

  /** Non-attribute sentences mixed into every note. */
  fillerFragments: string[];
  minFillerPerNote: number;
  maxFillerPerNote: number;

  thresholds: Thresholds;
}
