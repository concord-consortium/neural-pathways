import { STANDARD_L2_C, logisticRegression } from "../../src/core/math/regression";
import { pearson } from "../../src/core/math/statistics";
import { SolvedAttribute } from "./attributes";
import { AlienConfig } from "./config-types";
import { Rng, createRng } from "./rng";

export const TARGET_LABELS: Record<number, string> = { 1: "approach", 0: "wait" };

export interface OutcomeSummary {
  errorRateWhenBiasOn: number;
  errorRateWhenBiasOff: number;
  overallErrorRate: number;
  shareOfErrorsWhenBiasOn: number;
  corrCorrectWithBias: number;
  corrTargetWithBias: number;
  positiveTargetRate: number;
}

export interface Outcomes {
  target: number[];
  targetLabel: string[];
  classification: number[];
  classificationProbability: number[];
  /** 1 where the classification matched the target, 0 where it did not. */
  modelCorrect: number[];
  /**
   * Whether each conversation has the unrecorded factor (0 or 1). Internal to the generator: it is never
   * written to an attribute, a note or the dataset.
   */
  unrecorded: number[];
  /**
   * The logistic fit of the target on the pathway scores. The scores are already standardized
   * across the corpus, so it applies to them directly.
   */
  model: { coefficients: number[]; intercept: number };
  achieved: OutcomeSummary;
}

function errorRateOver(
  indices: number[], truth: number[], predicted: number[],
): number {
  if (indices.length === 0) return 0;
  let errors = 0;
  for (const i of indices) if (truth[i] !== predicted[i]) errors++;
  return errors / indices.length;
}

export function solveOutcomes(
  scores: number[][],
  solvedAttributes: SolvedAttribute[],
  config: AlienConfig,
  rng: Rng,
): Outcomes {
  const bias = solvedAttributes.find(attribute => attribute.key === config.biasAttributeKey);
  if (!bias) {
    throw new Error(`Bias attribute "${config.biasAttributeKey}" was not solved`);
  }
  const biasValues = bias.values;
  const truthScore = scores.map(row => row[config.truthPathway]);
  const n = truthScore.length;

  const offIndices: number[] = [];
  const onIndices: number[] = [];
  for (let i = 0; i < n; i++) (biasValues[i] === 1 ? onIndices : offIndices).push(i);
  if (onIndices.length === 0 || offIndices.length === 0) {
    throw new Error(`Bias attribute "${bias.key}" takes only one value; nothing to bias`);
  }

  // The unrecorded factor has its own stream, and the main stream draws one noise value per
  // conversation here, so the notes and activations drawn after this stage don't depend on the
  // unrecorded factor.
  const { rateWhenBiasOn, rateWhenBiasOff, effect } = config.unrecordedFactor;
  const unrecordedRng = createRng(config.unrecordedFactor.seed);
  const unrecorded = biasValues.map(value =>
    (unrecordedRng.next() < (value === 1 ? rateWhenBiasOn : rateWhenBiasOff) ? 1 : 0));
  const noise: number[] = [];
  for (let i = 0; i < n; i++) noise.push(rng.normal());

  // The right answer depends on the truth pathway and the unrecorded factor, never on the bias attribute itself.
  const target: number[] = truthScore.map((z, i) =>
    (z - effect * unrecorded[i] + config.targetOffset + config.targetNoiseSd * noise[i] > 0 ? 1 : 0));

  // The model is fitted without the unrecorded factor, so it leans on whatever pathway tracks it.
  const fit = logisticRegression(scores, target, { l2C: STANDARD_L2_C });
  if (!fit) {
    throw new Error(
      "The logistic fit of the target on the pathway scores failed: the target is all one class, or the "
      + "scores are degenerate. Check targetOffset and the unrecorded factor's effect.",
    );
  }
  if (!fit.converged) {
    throw new Error("The logistic fit of the target on the pathway scores did not converge");
  }
  const classification = fit.linearPredictor.map(value => (value >= 0 ? 1 : 0));
  const classificationProbability = fit.linearPredictor.map(value => 1 / (1 + Math.exp(-value)));
  const modelCorrect = target.map((value, i) => (value === classification[i] ? 1 : 0));

  const errorRateWhenBiasOn = errorRateOver(onIndices, target, classification);
  const errorRateWhenBiasOff = errorRateOver(offIndices, target, classification);
  const totalErrors = modelCorrect.filter(value => value === 0).length;
  const errorsWhenBiasOn = onIndices.filter(i => modelCorrect[i] === 0).length;

  return {
    target,
    targetLabel: target.map(value => TARGET_LABELS[value]),
    classification,
    classificationProbability,
    modelCorrect,
    unrecorded,
    model: { coefficients: fit.terms.map(term => term.coefficient), intercept: fit.intercept },
    achieved: {
      errorRateWhenBiasOn,
      errorRateWhenBiasOff,
      overallErrorRate: totalErrors / n,
      shareOfErrorsWhenBiasOn: totalErrors === 0 ? 0 : errorsWhenBiasOn / totalErrors,
      corrCorrectWithBias: pearson(modelCorrect, biasValues).r ?? 0,
      corrTargetWithBias: pearson(target, biasValues).r ?? 0,
      positiveTargetRate: target.reduce((sum, value) => sum + value, 0) / n,
    },
  };
}
