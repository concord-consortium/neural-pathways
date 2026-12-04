import { factorScores, FactorAnalysisFit } from "../alien/factor-analysis";
import { pearson } from "../../src/core/math/statistics";
import { Network } from "../../src/core/network/network";
import { ModelLayer } from "../../src/core/types/s3-data";
import { Encoder, encode } from "./encoder";

export interface TrainedModel {
  /** Sorted, as the pipeline sorts it. */
  vocabulary: string[];
  /** The mean of each word share across the conversations. */
  inputMean: number[];
  /** The population sd of each word share across the conversations. */
  inputSd: number[];
  encoder: Encoder;
  /** The mean of each raw neuron across the conversations. */
  neuronMean: number[];
  /** The population sd of each raw neuron across the conversations. */
  neuronSd: number[];
  /** Factor analysis on standardized neurons, rows put in authored order and signed. */
  pathwayFit: FactorAnalysisFit;
  /** The mean of each pathway's factor score across the conversations. */
  pathwayScoreMean: number[];
  /**
   * The sample sd of each pathway's factor score across the conversations. Factor scores shrink toward
   * 0, so their sd is below 1. pathway_importance is per sample sd, and the app sums score × importance
   * with no scaling, so the scores must be standardized, as the constructed datasets' are.
   */
  pathwayScoreSd: number[];
  /** Logistic regression on the raw neurons. */
  classifier: { coefficients: number[]; intercept: number };
}

export function standardizeInput(model: Pick<TrainedModel, "inputMean" | "inputSd">, shares: number[]): number[] {
  return shares.map((share, i) => (share - model.inputMean[i]) / model.inputSd[i]);
}

/** The raw tanh outputs of the encoder for a conversation's word shares. */
export function neuronsFor(
  model: Pick<TrainedModel, "inputMean" | "inputSd" | "encoder">, shares: number[],
): number[] {
  return encode(model.encoder, standardizeInput(model, shares));
}

/** The pathway factor scores for a conversation's word shares, in authored pathway order, unstandardized. */
export function factorScoresFor(
  model: Pick<TrainedModel, "inputMean" | "inputSd" | "encoder" | "neuronMean" | "neuronSd" | "pathwayFit">,
  shares: number[],
): number[] {
  const standardized = neuronsFor(model, shares).map((v, j) => (v - model.neuronMean[j]) / model.neuronSd[j]);
  return factorScores([standardized], model.pathwayFit)[0];
}

/**
 * The pathway scores for a conversation's word shares, in authored pathway order: its factor scores
 * standardized with the mean and sample sd they have across the conversations.
 */
export function pathwayScoresFor(model: TrainedModel, shares: number[]): number[] {
  return factorScoresFor(model, shares).map((v, p) => (v - model.pathwayScoreMean[p]) / model.pathwayScoreSd[p]);
}

/** The classifier's log-odds of the positive class. */
export function linearPredictorFor(model: TrainedModel, shares: number[]): number {
  const neurons = neuronsFor(model, shares);
  return neurons.reduce((sum, v, j) => sum + v * model.classifier.coefficients[j], model.classifier.intercept);
}

export interface AlignedPathways {
  /** The fit with its loadings rows permuted and signed. */
  fit: FactorAnalysisFit;
  /** The factor index used for each authored pathway. */
  factorFor: number[];
  /** |r| of each authored pathway with its factor. */
  scoreR: number[];
}

/**
 * Assigns each authored pathway a different factor, greedily by largest |r|. It flips each assigned
 * factor's loadings so its scores correlate positively with the pathway. The fit's rows come back
 * with the assigned factors first, in authored order, then any unassigned factors in their original
 * order. explainedVariancePerFactor follows the rows; the other fields (the per-neuron noiseVariance
 * and mean, and the totals) stay as they are.
 */
export function alignFactors(
  fit: FactorAnalysisFit, standardizedNeurons: number[][], authored: number[][],
): AlignedPathways {
  const scores = factorScores(standardizedNeurons, fit);
  const pathwayCount = authored[0].length;
  const factorCount = fit.loadings.length;
  const pairs: { pathway: number; factor: number; r: number }[] = [];
  for (let pathway = 0; pathway < pathwayCount; pathway++) {
    for (let factor = 0; factor < factorCount; factor++) {
      const { r } = pearson(scores.map(s => s[factor]), authored.map(a => a[pathway]));
      pairs.push({ pathway, factor, r: r ?? 0 });
    }
  }
  pairs.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));

  const factorFor = new Array<number>(pathwayCount).fill(-1);
  const signedR = new Array<number>(pathwayCount).fill(0);
  const used = new Set<number>();
  for (const { pathway, factor, r } of pairs) {
    if (factorFor[pathway] !== -1 || used.has(factor)) continue;
    factorFor[pathway] = factor;
    signedR[pathway] = r;
    used.add(factor);
  }

  const order = [...factorFor];
  for (let factor = 0; factor < factorCount; factor++) {
    if (!used.has(factor)) order.push(factor);
  }
  const sign = (factor: number) => {
    const pathway = factorFor.indexOf(factor);
    return pathway !== -1 && signedR[pathway] < 0 ? -1 : 1;
  };
  return {
    fit: {
      ...fit,
      loadings: order.map(factor => fit.loadings[factor].map(value => value * sign(factor))),
      explainedVariancePerFactor: order.map(factor => fit.explainedVariancePerFactor[factor]),
    },
    factorFor,
    scoreR: signedR.map(Math.abs),
  };
}

/**
 * The model as the app's Network, 30 -> 14 tanh -> 2 linear, fed word shares. The input standardization
 * is folded into layer 1: weight w / sd, bias b - sum(w * mean / sd). Layer 2's rows put the
 * classifier's log-odds in approach minus wait: wait = -1/2 (coefficients, intercept), approach = +1/2.
 */
export function toNetwork(model: TrainedModel): Network {
  const { encoder, inputMean, inputSd, classifier } = model;
  const firstWeights = encoder.weights.map(row => row.map((w, i) => w / inputSd[i]));
  const firstBiases = encoder.biases.map((b, j) =>
    b - encoder.weights[j].reduce((sum, w, i) => sum + w * inputMean[i] / inputSd[i], 0));
  return {
    vocabulary: model.vocabulary,
    input: "shares",
    layers: [
      { weights: firstWeights, biases: firstBiases, activation: "tanh" },
      {
        weights: [
          classifier.coefficients.map(c => -0.5 * c),
          classifier.coefficients.map(c => 0.5 * c),
        ],
        biases: [-0.5 * classifier.intercept, 0.5 * classifier.intercept],
        activation: "linear",
      },
    ],
  };
}

/**
 * The trained network's layer description: the input words, the encoder, whose neurons are the
 * dataset's recorded activations, and the classifier's two outputs. Sizes are read from the network.
 */
export function trainedLayers(network: Network): ModelLayer[] {
  if (network.layers.length !== 2) {
    throw new Error(
      `The trained network needs 2 layers, an encoder then a classifier, but has ${network.layers.length}`,
    );
  }
  const [encoder, classifier] = network.layers;
  return [
    { name: "Input words", size: network.vocabulary.length },
    { name: "Encoder", size: encoder.weights.length, activation_offset: 0 },
    { name: "Output", size: classifier.weights.length },
  ];
}
