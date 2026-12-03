import { FactorAnalysisFit } from "../alien/factor-analysis";
import { pathwayScoresFor, TrainedModel } from "./model";
import { wordContributions } from "./word-contributions";

const fit: FactorAnalysisFit = {
  loadings: [[1, -0.5], [0.3, 0.9]],
  noiseVariance: [0.5, 0.8],
  mean: [0, 0],
  explainedVariancePerFactor: [0.1, 0.2],
  explainedVarianceTotal: 0.3,
  iterations: 1,
  converged: true,
};
const model: TrainedModel = {
  vocabulary: ["a", "b", "c"],
  inputMean: [0.2, 0.5, 0.3],
  inputSd: [0.1, 0.4, 0.25],
  encoder: { weights: [[0.5, -1, 0.3], [-0.2, 0.4, 0.8]], biases: [0.1, -0.3] },
  neuronMean: [0.05, -0.1],
  neuronSd: [0.4, 0.6],
  pathwayFit: fit,
  classifier: { coefficients: [1.5, -0.7], intercept: 0.2 },
};

describe("wordContributions", () => {
  it("adds up to the full score minus the base for every pathway", () => {
    const item = wordContributions("ab12", [["a", "b"], ["b", "c"]], model, { seed: 1, orderings: 8 });
    item.unmasked_values.forEach((full, p) => {
      const total = item.words.reduce((s, w) => s + w.scores[p], item.base_values[p]);
      expect(total).toBeCloseTo(full, 10);
    });
  });

  it("uses the empty conversation as the base, with no NaN", () => {
    const item = wordContributions("ab12", [["a"]], model, { seed: 1, orderings: 4 });
    expect(item.base_values).toEqual(pathwayScoresFor(model, [0, 0, 0]));
    expect(item.base_values.every(Number.isFinite)).toBe(true);
  });

  it("scores [CLS] and [SEP] zero and keeps the turn layout", () => {
    const item = wordContributions("ab12", [["a", "b"], ["c"]], model, { seed: 1, orderings: 4 });
    expect(item.words.map(w => w.word)).toEqual(["[CLS]", "a", "b", "[SEP]", "c", "[SEP]"]);
    expect(item.words[0].scores.every(s => s === 0)).toBe(true);
    expect(item.words[3].scores.every(s => s === 0)).toBe(true);
  });

  it("is deterministic", () => {
    const turns = [["a", "b", "c"]];
    const config = { seed: 1, orderings: 4 };
    expect(wordContributions("ab12", turns, model, config)).toEqual(wordContributions("ab12", turns, model, config));
  });

  it("gives a lone token its whole change from the base", () => {
    const item = wordContributions("x", [["b"]], model, { seed: 1, orderings: 3 });
    const full = pathwayScoresFor(model, [0, 1, 0]);
    item.words[1].scores.forEach((s, p) => expect(s).toBeCloseTo(full[p] - item.base_values[p], 12));
  });

  it("scores out-of-vocabulary tokens zero and does not count them in the shares", () => {
    const item = wordContributions("x", [["a", "zzz"]], model, { seed: 1, orderings: 4 });
    expect(item.words[2].scores.every(s => s === 0)).toBe(true);
    expect(item.unmasked_values).toEqual(pathwayScoresFor(model, [1, 0, 0]));
  });

  it("does not depend on other conversations, only on seed and id", () => {
    const turns = [["a", "b", "c", "a"]];
    const first = wordContributions("one", turns, model, { seed: 1, orderings: 3 });
    wordContributions("two", turns, model, { seed: 1, orderings: 3 });
    expect(wordContributions("one", turns, model, { seed: 1, orderings: 3 })).toEqual(first);
  });

  it("approaches each token's exact Shapley value as the orderings grow", () => {
    const item = wordContributions("two", [["a", "b"]], model, { seed: 1, orderings: 2000 });
    const empty = pathwayScoresFor(model, [0, 0, 0]);
    const onlyA = pathwayScoresFor(model, [1, 0, 0]);
    const onlyB = pathwayScoresFor(model, [0, 1, 0]);
    const both = pathwayScoresFor(model, [0.5, 0.5, 0]);
    for (let p = 0; p < empty.length; p++) {
      const exactA = 0.5 * ((onlyA[p] - empty[p]) + (both[p] - onlyB[p]));
      const exactB = 0.5 * ((onlyB[p] - empty[p]) + (both[p] - onlyA[p]));
      expect(Math.abs(item.words[1].scores[p] - exactA)).toBeLessThan(2e-2);
      expect(Math.abs(item.words[2].scores[p] - exactB)).toBeLessThan(2e-2);
    }
  });

  it("gives every copy of a word the same scores, and still adds up", () => {
    const item = wordContributions("rep", [["a", "b", "a"], ["a", "c"]], model, { seed: 1, orderings: 5 });
    const copies = [1, 3, 5].map(i => item.words[i]);
    expect(copies.map(w => w.word)).toEqual(["a", "a", "a"]);
    for (const copy of copies) expect(copy.scores).toEqual(copies[0].scores);
    expect(item.words[2].scores).not.toEqual(copies[0].scores);
    item.unmasked_values.forEach((full, p) => {
      const total = item.words.reduce((s, w) => s + w.scores[p], item.base_values[p]);
      expect(total).toBeCloseTo(full, 10);
    });
  });
});
