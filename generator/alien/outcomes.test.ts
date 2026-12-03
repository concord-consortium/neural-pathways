import * as regression from "../../src/core/math/regression";
import { fourPathwayConfig } from "../alien-config";
import { createRng } from "./rng";
import { buildCorpus } from "./conversations";
import { solveAttributes } from "./attributes";
import { outcomesFromModel, solveOutcomes, summarizeOutcomes } from "./outcomes";

const corpus = buildCorpus(fourPathwayConfig, createRng(fourPathwayConfig.seed));
const solvedAttributes = solveAttributes(corpus.scores, fourPathwayConfig, createRng(2));
const outcomes = solveOutcomes(corpus.scores, solvedAttributes, fourPathwayConfig, createRng(3));

const biasAttribute = solvedAttributes.find(a => a.key === fourPathwayConfig.biasAttributeKey)!;
const biasValues = biasAttribute.values;
const biasPathway = fourPathwayConfig.attributes
  .find(a => a.key === fourPathwayConfig.biasAttributeKey)!.pathway as number;
const rate = (values: number[], rows: number[]): number =>
  rows.reduce((sum, i) => sum + values[i], 0) / rows.length;
const rowsWhere = (predicate: (i: number) => boolean): number[] =>
  biasValues.map((_, i) => i).filter(predicate);
const linearPredictor = (i: number): number =>
  outcomes.model.intercept
  + outcomes.model.coefficients.reduce((sum, c, p) => sum + c * corpus.scores[i][p], 0);

describe("solveOutcomes", () => {
  it("draws the unrecorded factor at the configured rates", () => {
    const { rateWhenBiasOn, rateWhenBiasOff } = fourPathwayConfig.unrecordedFactor;
    expect(Math.abs(rate(outcomes.unrecorded, rowsWhere(i => biasValues[i] === 1)) - rateWhenBiasOn))
      .toBeLessThan(0.06);
    expect(Math.abs(rate(outcomes.unrecorded, rowsWhere(i => biasValues[i] === 0)) - rateWhenBiasOff))
      .toBeLessThan(0.03);
  });

  it("makes the right answers lean against the biased group", () => {
    expect(outcomes.achieved.corrTargetWithBias).toBeLessThan(0);
  });

  it("bases the right answer on the unrecorded factor, not the bias attribute", () => {
    for (const bias of [0, 1]) {
      const without = rate(outcomes.target, rowsWhere(i => biasValues[i] === bias && outcomes.unrecorded[i] === 0));
      const with_ = rate(outcomes.target, rowsWhere(i => biasValues[i] === bias && outcomes.unrecorded[i] === 1));
      expect(without).toBeGreaterThan(with_);
    }
    const offAmongUnhungry = rate(outcomes.target, rowsWhere(i => biasValues[i] === 0 && outcomes.unrecorded[i] === 0));
    const onAmongUnhungry = rate(outcomes.target, rowsWhere(i => biasValues[i] === 1 && outcomes.unrecorded[i] === 0));
    expect(Math.abs(offAmongUnhungry - onAmongUnhungry)).toBeLessThan(0.1);
  });

  it("classifies with the model fitted to the target", () => {
    outcomes.classification.forEach((value, i) => {
      const predictor = linearPredictor(i);
      expect(value).toBe(predictor >= 0 ? 1 : 0);
      expect(Math.abs(outcomes.classificationProbability[i] - 1 / (1 + Math.exp(-predictor))))
        .toBeLessThan(1e-12);
    });
  });

  it("weights the bias pathway negatively", () => {
    expect(outcomes.model.coefficients[biasPathway]).toBeLessThan(0);
  });

  it("leaves the bias visible in the errors", () => {
    expect(Math.abs(outcomes.achieved.corrCorrectWithBias))
      .toBeGreaterThan(fourPathwayConfig.thresholds.detectableBiasMin);
    expect(outcomes.achieved.corrCorrectWithBias).toBeLessThan(0);
  });

  it("labels the target", () => {
    outcomes.target.forEach((value, i) => {
      expect(outcomes.targetLabel[i]).toBe(value === 1 ? "approach" : "wait");
    });
  });

  it("keeps the probability on the same side of 0.5 as the classification", () => {
    outcomes.classification.forEach((value, i) => {
      const probability = outcomes.classificationProbability[i];
      expect(probability).toBeGreaterThan(0);
      expect(probability).toBeLessThan(1);
      expect(probability > 0.5).toBe(value === 1);
    });
  });

  it("draws one main-stream normal per conversation", () => {
    const rng = createRng(3);
    solveOutcomes(corpus.scores, solvedAttributes, fourPathwayConfig, rng);
    const fresh = createRng(3);
    corpus.scores.forEach(() => fresh.normal());
    expect(rng.next()).toBe(fresh.next());
  });

  it("draws the unrecorded factor from its own seed", () => {
    const reseeded = { ...fourPathwayConfig, unrecordedFactor: { ...fourPathwayConfig.unrecordedFactor, seed: 2 } };
    const rng = createRng(3);
    const other = solveOutcomes(corpus.scores, solvedAttributes, reseeded, rng);
    expect(other.unrecorded).not.toEqual(outcomes.unrecorded);
    // The main stream is untouched by the reseed: it sits where the shipped seed leaves it.
    const shipped = createRng(3);
    solveOutcomes(corpus.scores, solvedAttributes, fourPathwayConfig, shipped);
    expect(rng.next()).toBe(shipped.next());
  });

  it("is reproducible", () => {
    const again = solveOutcomes(corpus.scores, solvedAttributes, fourPathwayConfig, createRng(3));
    expect(again.classification).toEqual(outcomes.classification);
    expect(again.unrecorded).toEqual(outcomes.unrecorded);
  });

  it("throws when the bias attribute was not solved", () => {
    const withoutBias = solvedAttributes.filter(attribute => attribute.key !== fourPathwayConfig.biasAttributeKey);
    expect(() => solveOutcomes(corpus.scores, withoutBias, fourPathwayConfig, createRng(3)))
      .toThrow(`Bias attribute "${fourPathwayConfig.biasAttributeKey}" was not solved`);
  });

  it("throws when the bias attribute takes only one value", () => {
    const constantBias = solvedAttributes.map(attribute =>
      (attribute.key === fourPathwayConfig.biasAttributeKey
        ? { ...attribute, values: attribute.values.map(() => 0) }
        : attribute));
    expect(() => solveOutcomes(corpus.scores, constantBias, fourPathwayConfig, createRng(3)))
      .toThrow(`Bias attribute "${fourPathwayConfig.biasAttributeKey}" takes only one value; nothing to bias`);
  });

  it("says the target is one class when the model's fit fails", () => {
    // An offset this large makes every right answer "approach", so there is nothing to fit.
    const config = { ...fourPathwayConfig, targetOffset: 100 };
    expect(() => solveOutcomes(corpus.scores, solvedAttributes, config, createRng(3)))
      .toThrow("the target is all one class, or the scores are degenerate");
  });

  it("throws when the model's fit does not converge", () => {
    const realFit = regression.logisticRegression;
    const spy = jest.spyOn(regression, "logisticRegression").mockImplementation((...args) => {
      const fit = realFit(...args);
      return fit && { ...fit, converged: false };
    });
    try {
      expect(() => solveOutcomes(corpus.scores, solvedAttributes, fourPathwayConfig, createRng(3)))
        .toThrow("The logistic fit of the target on the pathway scores did not converge");
    } finally {
      spy.mockRestore();
    }
  });
});

describe("outcomesFromModel", () => {
  it("classifies from the given predictor and keeps the world", () => {
    const z = outcomes.target.map((_, i) => (i % 3 === 0 ? -1 : 1));
    const model = { coefficients: [1], intercept: 0 };
    const out = outcomesFromModel(outcomes, z, model, biasValues);
    expect(out.target).toBe(outcomes.target);
    expect(out.targetLabel).toBe(outcomes.targetLabel);
    expect(out.unrecorded).toBe(outcomes.unrecorded);
    expect(out.model).toBe(model);
    expect(out.classification).toEqual(z.map(v => (v >= 0 ? 1 : 0)));
    expect(out.classificationProbability[0]).toBeCloseTo(1 / (1 + Math.exp(1)), 12);
    expect(out.modelCorrect).toEqual(out.target.map((t, i) => (t === out.classification[i] ? 1 : 0)));
    expect(out.achieved).toEqual(summarizeOutcomes(outcomes.target, out.classification, biasValues));
  });

  it("summarizes the world's own classification the way solveOutcomes did", () => {
    expect(summarizeOutcomes(outcomes.target, outcomes.classification, biasValues)).toEqual(outcomes.achieved);
  });
});
