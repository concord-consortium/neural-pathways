/**
 * @jest-environment node
 */
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { fourPathwayConfig } from "../alien-config";
import { createRng } from "./rng";
import { buildCorpus } from "./conversations";
import { solveAttributes } from "./attributes";
import { solveOutcomes } from "./outcomes";
import { TemplateNoteRenderer, renderNotes } from "./notes";
import { S3ShapItem } from "../../src/core/types/s3-data";
import { buildDataset, conversationId, conversationText, wordScoreMax, writeDataset } from "./emit";
import { buildActivations } from "./activations";
import * as regression from "../../src/core/math/regression";
import { logisticRegression, STANDARD_L2_C } from "../../src/core/math/regression";

const config = { ...fourPathwayConfig, conversationCount: 200 };
const corpus = buildCorpus(config, createRng(config.seed));
const solvedAttributes = solveAttributes(corpus.scores, config, createRng(2));
const outcomes = solveOutcomes(corpus.scores, solvedAttributes, config, createRng(3));
const notes = renderNotes(solvedAttributes, config, new TemplateNoteRenderer(config), createRng(4));
const activations = buildActivations(corpus.scores, config, createRng(5));
const dataset = buildDataset({ corpus, solvedAttributes, outcomes, notes, activations, config });

describe("conversationText and conversationId", () => {
  it("joins words within a turn and turns with newlines", () => {
    expect(conversationText([["a", "b"], ["c"]])).toBe("a b\nc");
  });

  it("hashes to 12 hex characters", () => {
    expect(conversationId("hello")).toMatch(/^[0-9a-f]{12}$/);
    expect(conversationId("hello")).toBe(conversationId("hello"));
    expect(conversationId("hello")).not.toBe(conversationId("goodbye"));
  });
});

describe("buildDataset", () => {
  it("gives every conversation a unique id", () => {
    expect(new Set(dataset.ids).size).toBe(config.conversationCount);
  });

  it("declares one fit with four pathways and a fourteen-neuron activation model", () => {
    const fit = dataset.index.metadata.fa_fits[config.fitName];
    expect(fit.n_pathways).toBe(4);
    expect(fit.source_split).toBe(config.reviewSetName);
    expect(fit.explained_variance_per_pathway).toHaveLength(4);
    expect(fit.pathway_importance).toHaveLength(4);
    expect(fit.loadings).toHaveLength(4);
    expect(fit.loadings![0]).toHaveLength(14);
    expect(fit.noise_variance).toHaveLength(14);
    expect(fit.scaler_mean).toHaveLength(14);
    expect(fit.scaler_scale).toHaveLength(14);
    expect(fit.explained_variance_total).toBeCloseTo(0.9, 8);
  });

  it("fits importance against the model's probabilities", () => {
    const fit = dataset.index.metadata.fa_fits[config.fitName];
    const expected = logisticRegression(
      corpus.scores, outcomes.classificationProbability, { probabilityTarget: true, l2C: STANDARD_L2_C },
    )!;
    expect(fit.pathway_importance).toEqual(expected.terms.map(term => term.coefficient));
    expect(fit.pathway_importance_intercept).toBe(expected.intercept);
  });

  it("throws when the importance fit fails", () => {
    // Probabilities with no spread give the fit nothing to explain, so it returns null.
    const flat = { ...outcomes, classificationProbability: outcomes.classificationProbability.map(() => 0.5) };
    expect(() => buildDataset({ corpus, solvedAttributes, outcomes: flat, notes, activations, config }))
      .toThrow("pathway_importance: the logistic fit failed");
  });

  it("throws when the importance fit does not converge", () => {
    const realFit = regression.logisticRegression;
    const spy = jest.spyOn(regression, "logisticRegression").mockImplementation((...args) => {
      const fit = realFit(...args);
      return fit && { ...fit, converged: false };
    });
    try {
      expect(() => buildDataset({ corpus, solvedAttributes, outcomes, notes, activations, config }))
        .toThrow("pathway_importance: the logistic fit did not converge within its iteration cap");
    } finally {
      spy.mockRestore();
    }
  });

  it("labels the conversations as training data", () => {
    const fit = dataset.index.metadata.fa_fits[config.fitName];
    expect(fit.source_split).toBe("train");
    expect(Object.keys(dataset.index.metadata.review_sets!)).toEqual(["train"]);
  });

  it("sets pathway score bounds to the corpus column extremes", () => {
    const fit = dataset.index.metadata.fa_fits[config.fitName];
    for (let p = 0; p < config.pathwayCount; p++) {
      const column = corpus.scores.map(row => row[p]);
      expect(fit.pathway_score_min[p]).toBe(Math.min(...column));
      expect(fit.pathway_score_max[p]).toBe(Math.max(...column));
      // Standardized scores straddle zero.
      expect(fit.pathway_score_min[p]).toBeLessThan(0);
      expect(fit.pathway_score_max[p]).toBeGreaterThan(0);
    }
  });

  it("sets the word score maximum to the largest |score| in the SHAP buckets", () => {
    const fit = dataset.index.metadata.fa_fits[config.fitName];
    let largest = 0;
    for (const bucket of dataset.shapBuckets.values()) {
      for (const review of bucket.reviews) {
        for (const { scores } of review.words) {
          for (const score of scores) largest = Math.max(largest, Math.abs(score));
        }
      }
    }
    expect(largest).toBeGreaterThan(0);
    expect(fit.word_score_max).toBe(largest);
  });

  it("reports explained variance from the loadings, summing to the configured total", () => {
    const fit = dataset.index.metadata.fa_fits[config.fitName];
    const shares = fit.explained_variance_per_pathway;
    expect(shares.reduce((s, v) => s + v, 0)).toBeCloseTo(fit.explained_variance_total!, 8);
    shares.forEach((share, p) => {
      expect(share).toBeCloseTo(config.targetVarianceShares[p] * 0.9, 8);
      const energy = fit.loadings![p].reduce((s, v) => s + v * v, 0);
      expect(share).toBeCloseTo(energy / 14, 10);
    });
  });

  it("carries the attribute definitions, hidden flags included", () => {
    const definitions = dataset.index.metadata.attributes!;
    expect(definitions.map(d => d.key)).toEqual(config.attributes.map(a => a.key));
    expect(definitions.find(d => d.key === "resource_stressed")!.hidden).toBe(true);
    expect(definitions.find(d => d.key === "voices_raised")!.hidden).toBe(false);
    const groupSize = definitions.find(d => d.key === "group_size")!;
    expect(groupSize.min).toBe(1);
    expect(groupSize.max).toBe(6);
  });

  it("writes every attribute onto every review, hidden included", () => {
    for (const review of dataset.index.reviews) {
      expect(Object.keys(review.attributes!).sort())
        .toEqual(config.attributes.map(a => a.key).sort());
    }
  });

  it("carries each item's reconstruction R2 under the fit name", () => {
    dataset.index.reviews.forEach((review, i) => {
      expect(review.reconstruction_r2).toEqual({ [config.fitName]: activations.reconstructionR2[i] });
    });
  });

  it("buckets each conversation's raw activations by the first two characters of its id", () => {
    let total = 0;
    for (const [bucket, wire] of dataset.activationBuckets) {
      for (const item of wire.reviews) {
        expect(item.id.slice(0, 2)).toBe(bucket);
        expect(item.activations).toHaveLength(14);
        total++;
      }
    }
    expect(total).toBe(config.conversationCount);
    const first = dataset.ids[0];
    const entry = dataset.activationBuckets.get(first.slice(0, 2))!.reviews.find(r => r.id === first)!;
    expect(entry.activations).toEqual(activations.raw[0]);
  });

  it("carries observation, labels, and variance fractions", () => {
    dataset.index.reviews.forEach((review, i) => {
      expect(review.observation).toBe(notes[i]);
      expect(review.target).toBe(outcomes.target[i]);
      expect(review.target_label).toBe(outcomes.targetLabel[i]);
      expect(review.classification).toBe(outcomes.classification[i]);
      expect(review.has_shap).toEqual([config.fitName]);
      expect(review.sources).toEqual({ [config.reviewSetName]: [i] });
      const fractions = review.pathway_variance_fractions[config.fitName];
      expect(fractions.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 10);
    });
  });

  it("produces SHAP that adds up exactly", () => {
    const scoreById = new Map(dataset.index.reviews.map(r => [r.id, r.pathway_scores[config.fitName]]));
    let checked = 0;
    for (const bucket of dataset.shapBuckets.values()) {
      for (const entry of bucket.reviews) {
        const expected = scoreById.get(entry.id)!;
        for (let p = 0; p < config.pathwayCount; p++) {
          const total = entry.words.reduce((sum, word) => sum + word.scores[p], entry.base_values[p]);
          expect(Math.abs(total - expected[p])).toBeLessThan(config.thresholds.shapTolerance);
          expect(Math.abs(entry.unmasked_values[p] - expected[p])).toBeLessThan(1e-12);
        }
        checked++;
      }
    }
    expect(checked).toBe(config.conversationCount);
  });

  it("gives separator tokens zero weight in every pathway", () => {
    const first = [...dataset.shapBuckets.values()][0].reviews[0];
    expect(first.words[0].word).toBe("[CLS]");
    expect(first.words[first.words.length - 1].word).toBe("[SEP]");
    for (const word of first.words) {
      if (word.word === "[CLS]" || word.word === "[SEP]") {
        // eslint-disable-next-line jest/no-conditional-expect -- only [CLS]/[SEP] carry zero score
        expect(word.scores.every(score => score === 0)).toBe(true);
      }
    }
  });

  it("buckets each conversation's SHAP by the first two characters of its id", () => {
    for (const [bucket, contents] of dataset.shapBuckets) {
      expect(bucket).toMatch(/^[0-9a-f]{2}$/);
      for (const entry of contents.reviews) expect(entry.id.slice(0, 2)).toBe(bucket);
    }
  });
});

describe("wordScoreMax", () => {
  it("counts a negative score by its size", () => {
    const review = (scores: number[][]) =>
      ({ id: "x", words: scores.map(s => ({ word: "w", scores: s })), base_values: [], unmasked_values: [] });
    const buckets = [
      { reviews: [review([[0.1, -0.2], [0.05, 0]])] },
      { reviews: [review([[0.3, -0.7]]), review([[0, 0.4]])] },
    ];
    expect(wordScoreMax(buckets)).toBe(0.7);
  });

  it("is 0 with no words", () => {
    expect(wordScoreMax([])).toBe(0);
  });
});

describe("writeDataset", () => {
  it("writes the index and the shap buckets under the fit name", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "alien-emit-"));
    try {
      writeDataset(dir, dataset);
      const index = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"));
      expect(index.reviews).toHaveLength(config.conversationCount);
      const bucket = [...dataset.shapBuckets.keys()][0];
      const shapPath = path.join(dir, "shap", config.fitName, `${bucket}.json`);
      expect(fs.existsSync(shapPath)).toBe(true);
      const activationFile = path.join(dir, "activations", `${dataset.ids[0].slice(0, 2)}.json`);
      expect(fs.existsSync(activationFile)).toBe(true);
      const wire = JSON.parse(fs.readFileSync(activationFile, "utf8"));
      expect(wire.reviews.some((r: { id: string }) => r.id === dataset.ids[0])).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("replaces a previous run rather than merging into it", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "alien-emit-"));
    try {
      fs.mkdirSync(path.join(dir, "shap", "stale-fit"), { recursive: true });
      fs.writeFileSync(path.join(dir, "shap", "stale-fit", "aa.json"), "{}");
      writeDataset(dir, dataset);
      expect(fs.existsSync(path.join(dir, "shap", "stale-fit"))).toBe(false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

/** Each column shifted to mean 0 and scaled to sample sd 1. */
function standardizeColumns(rows: number[][]): number[][] {
  const n = rows.length;
  const mean = rows[0].map((_, p) => rows.reduce((sum, row) => sum + row[p], 0) / n);
  const sd = rows[0].map((_, p) => Math.sqrt(rows.reduce((sum, row) => sum + (row[p] - mean[p]) ** 2, 0) / (n - 1)));
  return rows.map(row => row.map((v, p) => (v - mean[p]) / sd[p]));
}

describe("buildDataset with another model's scores and SHAP items", () => {
  const raw = dataset.ids.map((_, i) => [0.5 + i, Math.sin(i), Math.cos(i * 2), (i % 7) - 3]);
  const pathwayScores = standardizeColumns(raw);
  const shapItems: S3ShapItem[] = dataset.ids.map((id, i) => ({
    id,
    base_values: [0, 0, 0, 0],
    unmasked_values: [...pathwayScores[i]],
    words: [{ word: "x", scores: [i, 0, 0, 0] }],
  }));

  it("writes the given pathway scores and SHAP items instead of the corpus's", () => {
    const base = { corpus, solvedAttributes, outcomes, notes, activations, config };
    const given = buildDataset({ ...base, pathwayScores, shapItems });
    expect(given.index.reviews[0].pathway_scores[config.fitName]).toEqual(pathwayScores[0]);
    const fit = given.index.metadata.fa_fits[config.fitName];
    expect(fit.pathway_score_max![0]).toBe(pathwayScores[dataset.ids.length - 1][0]);
    expect(fit.pathway_score_min![0]).toBe(pathwayScores[0][0]);
    const expected = logisticRegression(
      pathwayScores, outcomes.classificationProbability, { probabilityTarget: true, l2C: STANDARD_L2_C },
    )!;
    expect(fit.pathway_importance).toEqual(expected.terms.map(term => term.coefficient));
    expect(fit.pathway_importance_intercept).toBe(expected.intercept);
    const bucket = given.ids[0].slice(0, 2);
    expect(given.shapBuckets.get(bucket)!.reviews.find(r => r.id === given.ids[0])).toEqual(shapItems[0]);
  });

  it("throws, naming the pathway, when the given scores aren't standardized", () => {
    const base = { corpus, solvedAttributes, outcomes, notes, activations, config };
    const scaled = pathwayScores.map(row => row.map((v, p) => (p === 2 ? 0.8 * v : v)));
    expect(() => buildDataset({ ...base, pathwayScores: scaled, shapItems }))
      .toThrow(/Pathway 2's scores have mean .* and sample sd 0.8000/);
    const shifted = pathwayScores.map(row => row.map((v, p) => (p === 1 ? v + 0.1 : v)));
    expect(() => buildDataset({ ...base, pathwayScores: shifted, shapItems }))
      .toThrow(/Pathway 1's scores have mean 0.1000/);
  });

  it("throws when the SHAP items don't match the conversations", () => {
    const base = { corpus, solvedAttributes, outcomes, notes, activations, config };
    expect(() => buildDataset({ ...base, shapItems: shapItems.slice(1) })).toThrow(/SHAP items/);
    const swapped = [shapItems[1], shapItems[0], ...shapItems.slice(2)];
    expect(() => buildDataset({ ...base, shapItems: swapped })).toThrow(/SHAP item 0/);
  });
});
