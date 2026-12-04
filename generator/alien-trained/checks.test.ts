import { createRng } from "../alien/rng";
import { runTrainedChecks } from "./checks";
import { generateTrained, TrainedRun } from "./pipeline";
import { formatTrainedSummary } from "./summary";
import { tiny } from "./test-config";

const run = generateTrained(tiny);

function result(checked: TrainedRun, name: string) {
  return runTrainedChecks(checked).find(r => r.name === name);
}

/** The run with its emitted neurons replaced, and the scaler brought into line with them. */
function withNeurons(source: TrainedRun, standardized: number[][]): TrainedRun {
  const scalerMean = standardized[0].map(() => 2);
  const scalerScale = standardized[0].map(() => 0.5);
  const raw = standardized.map(row => row.map((v, j) => v * scalerScale[j] + scalerMean[j]));
  return { ...source, activations: { ...source.activations, standardized, raw, scalerMean, scalerScale } };
}

function standardize(rows: number[][]): number[][] {
  const n = rows.length;
  const mean = rows[0].map((_, j) => rows.reduce((sum, row) => sum + row[j], 0) / n);
  const sd = rows[0].map((_, j) => Math.sqrt(rows.reduce((sum, row) => sum + (row[j] - mean[j]) ** 2, 0) / n));
  return rows.map(row => row.map((v, j) => (v - mean[j]) / sd[j]));
}

/**
 * Fourteen neurons that are each a noisy copy of one authored pathway (neuron j follows pathway j mod 3).
 * The pathways' noise levels differ, so factor analysis can tell their factors apart.
 */
function neuronsFromScores(source: TrainedRun): TrainedRun {
  const rng = createRng(5);
  const noise = [0.05, 0.2, 0.4];
  const scores = standardize(source.corpus.scores.map(row => row.slice(0, 3)));
  const standardized = scores.map(row =>
    Array.from({ length: 14 }, (_, j) => row[j % 3] + noise[j % 3] * rng.normal()));
  return withNeurons(source, standardize(standardized));
}

describe("runTrainedChecks", () => {
  it("passes SHAP additivity, network-is-the-model, model-learned-from-target and hunger-is-unrecorded", () => {
    const results = runTrainedChecks(run);
    for (const name of [
      "shap-additivity", "network-is-the-model", "model-learned-from-target", "hunger-is-unrecorded",
      "layers-describe-the-data",
    ]) {
      expect(results.find(r => r.name === name)).toMatchObject({ passed: true });
    }
  });

  it("reports every check it runs in memory by name, in order", () => {
    expect(runTrainedChecks(run).map(r => r.name)).toEqual([
      "shap-additivity", "note-evidence", "achieved-correlations", "word-coverage",
      "target-follows-bias", "bias-is-detectable", "errors-include-unfair-waits", "hunger-is-unrecorded",
      "bias-pathway-agrees", "decoys-are-decoys", "pathways-are-orthogonal",
      "model-learned-from-target", "importance-explains-model", "fa-recovers-pathways",
      "attributes-follow-trained-pathways", "network-is-the-model", "layers-describe-the-data",
    ]);
  });

  it("checks pathways-are-orthogonal on the authored scores, which build the world", () => {
    const scores = run.corpus.scores.map(row => [row[0], row[0], ...row.slice(2)]);
    const broken = { ...run, corpus: { ...run.corpus, scores } };
    const found = result(broken, "pathways-are-orthogonal");
    expect(found?.passed).toBe(false);
    expect(found?.detail).toContain("P0 vs P1: 1.000");
  });

  it("checks bias-pathway-agrees on the trained scores", () => {
    const pathway = tiny.attributes.find(a => a.key === tiny.biasAttributeKey)?.pathway as number;
    expect(result(run, "bias-pathway-agrees")?.passed).toBe(true);
    const pathwayScores = run.pathwayScores.map(row => row.map((v, p) => (p === pathway ? -v : v)));
    expect(result({ ...run, pathwayScores }, "bias-pathway-agrees")?.passed).toBe(false);
  });

  it("checks decoys-are-decoys on the trained scores", () => {
    const decoy = tiny.attributes.find(a => a.pathway === null)?.key as string;
    const values = run.solvedAttributes.find(a => a.key === decoy)?.values as number[];
    const pathwayScores = run.pathwayScores.map((row, i) => [values[i], ...row.slice(1)]);
    const found = result({ ...run, pathwayScores }, "decoys-are-decoys");
    expect(found?.passed).toBe(false);
    expect(found?.detail).toContain(`${decoy} vs pathway 0: 1.000`);
  });

  it("passes fa-recovers-pathways when each emitted neuron is a noisy copy of one authored pathway", () => {
    expect(result(neuronsFromScores(run), "fa-recovers-pathways")).toMatchObject({ passed: true });
  });

  it("fails fa-recovers-pathways, naming the pathways, when the emitted neurons are noise", () => {
    const rng = createRng(9);
    const noise = run.activations.standardized.map(row => row.map(() => rng.normal()));
    const found = result(withNeurons(run, noise), "fa-recovers-pathways");
    expect(found?.passed).toBe(false);
    expect(found?.detail).toMatch(/mixed pathways: P\d/);
  });

  it("fails model-learned-from-target when the emitted classification is changed", () => {
    const classification = [...run.outcomes.classification];
    classification[0] = 1 - classification[0];
    const broken = { ...run, outcomes: { ...run.outcomes, classification } };
    expect(result(broken, "model-learned-from-target")?.passed).toBe(false);
  });

  it("fails importance-explains-model when the importance is reversed", () => {
    const { index } = run.dataset;
    const fit = index.metadata.fa_fits[tiny.fitName];
    const reversed = { ...fit, pathway_importance: fit.pathway_importance.map(v => -v) };
    const metadata = { ...index.metadata, fa_fits: { ...index.metadata.fa_fits, [tiny.fitName]: reversed } };
    const broken = { ...run, dataset: { ...run.dataset, index: { ...index, metadata } } };
    expect(result(broken, "importance-explains-model")?.passed).toBe(false);
  });

  describe("attributes-follow-trained-pathways", () => {
    const name = "attributes-follow-trained-pathways";
    // Pathway scores that follow the authored ones, so each attribute correlates at about its target.
    const aligned = {
      ...run,
      pathwayScores: standardize(run.corpus.scores.map(row => row.slice(0, tiny.pathwayCount))),
    };
    const biasPathway = tiny.attributes.find(a => a.key === tiny.biasAttributeKey)?.pathway as number;

    it("passes when the scores follow the authored pathways", () => {
      expect(result(aligned, name)).toMatchObject({ passed: true });
    });

    it("fails, naming the direction, when the scores are reversed", () => {
      const reversed = { ...aligned, pathwayScores: aligned.pathwayScores.map(row => row.map(v => -v)) };
      const found = result(reversed, name);
      expect(found?.passed).toBe(false);
      expect(found?.detail).toMatch(/not in the direction of its target/);
    });

    it("fails on the bias floor alone when the bias pathway is mostly noise but still points the right way", () => {
      const rng = createRng(3);
      const pathwayScores = aligned.pathwayScores.map(row =>
        row.map((v, p) => (p === biasPathway ? 0.5 * v + rng.normal() : v)));
      const found = result({ ...aligned, pathwayScores }, name);
      expect(found?.passed).toBe(false);
      expect(found?.detail).toMatch(/\|r\| 0\.\d+ < 0\.55/);
      expect(found?.detail).not.toMatch(/not in the direction/);
    });
  });

  it("fails network-is-the-model when a weight is changed", () => {
    const { index } = run.dataset;
    const network = JSON.parse(JSON.stringify(index.metadata.network));
    network.layers[0].weights[0][0] += 1;
    const metadata = { ...index.metadata, network };
    const broken = { ...run, dataset: { ...run.dataset, index: { ...index, metadata } } };
    expect(result(broken, "network-is-the-model")?.passed).toBe(false);
  });

  it("fails network-is-the-model when the output layer is swapped, though the first layer still matches", () => {
    const { index } = run.dataset;
    const network = JSON.parse(JSON.stringify(index.metadata.network));
    network.layers[1].weights.reverse();
    network.layers[1].biases.reverse();
    const metadata = { ...index.metadata, network };
    const broken = { ...run, dataset: { ...run.dataset, index: { ...index, metadata } } };
    const found = result(broken, "network-is-the-model");
    expect(found?.passed).toBe(false);
    expect(found?.detail).toContain(`${tiny.conversationCount} of ${tiny.conversationCount} classifications differ`);
  });
});

describe("formatTrainedSummary", () => {
  it("names both seeds, both models, the recovery and every check", () => {
    const checks = runTrainedChecks(run);
    const text = formatTrainedSummary(run, checks);
    expect(text).toContain(`encoder seed ${tiny.encoder.seed}`);
    expect(text).toContain(`trained alien dataset — seed ${tiny.seed},`);
    expect(text).toContain("world-outcomes model");
    expect(text).toContain("recovery r");
    expect(text).toContain("importance agrees");
    for (const check of checks) expect(text).toContain(check.name);
  });
});
