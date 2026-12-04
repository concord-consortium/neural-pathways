import { logisticRegression, STANDARD_L2_C } from "../../src/core/math/regression";
import { wordShares } from "../../src/core/network/forward";
import { threePathwayConfig } from "../alien-config";
import { reconstructionR2 } from "../alien/activations";
import * as factorAnalysis from "../alien/factor-analysis";
import { generate } from "../alien/pipeline";
import { factorScoresFor } from "./model";
import { generateTrained } from "./pipeline";
import { tiny } from "./test-config";

describe("generateTrained", () => {
  const run = generateTrained(tiny);

  it("draws the same conversations as the constructed generator with the same seed", () => {
    const constructed = generate({ ...threePathwayConfig, conversationCount: 60, network: undefined });
    expect(run.dataset.texts).toEqual(constructed.dataset.texts);
  });

  it("is deterministic", () => {
    expect(generateTrained(tiny).dataset.index).toEqual(run.dataset.index);
  });

  it("emits the trained scores and a 30 -> 14 -> 2 network on word shares", () => {
    expect(run.dataset.index.reviews[0].pathway_scores[tiny.fitName]).toEqual(run.pathwayScores[0]);
    expect(run.dataset.index.metadata.network?.layers.map(l => l.biases.length)).toEqual([14, 2]);
    expect(run.dataset.index.metadata.network?.layers[0].weights[0]).toHaveLength(30);
    expect(run.dataset.index.metadata.network?.input).toBe("shares");
  });

  it("activation files hold the raw neurons", () => {
    expect(run.activations.raw[0]).toHaveLength(14);
    const id = run.dataset.ids[0];
    const bucket = run.dataset.activationBuckets.get(id.slice(0, 2));
    expect(bucket?.reviews.find(review => review.id === id)?.activations).toEqual(run.activations.raw[0]);
  });

  it("keeps the authored scores in the corpus and the model's scores in the output", () => {
    expect(run.pathwayScores).not.toEqual(run.corpus.scores);
    expect(run.aligned.fit.loadings).toHaveLength(3);
  });

  it("emits pathway scores on which the app's importance sum is the importance fit's prediction", () => {
    const fit = run.dataset.index.metadata.fa_fits[tiny.fitName];
    const probabilities = run.outcomes.classificationProbability;
    const expected = logisticRegression(
      run.pathwayScores, probabilities, { probabilityTarget: true, l2C: STANDARD_L2_C },
    );
    run.dataset.index.reviews.forEach((review, i) => {
      const scores = review.pathway_scores[tiny.fitName];
      const sum = scores.reduce(
        (total, score, p) => total + score * fit.pathway_importance[p], fit.pathway_importance_intercept as number,
      );
      expect(Math.abs(sum - expected!.linearPredictor[i])).toBeLessThan(1e-9);
    });
  });

  it("emits loadings that, times the emitted scores, rebuild the neurons as factor analysis does", () => {
    const fit = run.dataset.index.metadata.fa_fits[tiny.fitName];
    const loadings = fit.loadings as number[][];
    [0, 1, 2].forEach(i => {
      const scores = run.dataset.index.reviews[i].pathway_scores[tiny.fitName];
      const factors = factorScoresFor(run.model, wordShares(run.model.vocabulary, run.dataset.texts[i]));
      loadings[0].forEach((_, j) => {
        const heatmap = scores.reduce((sum, score, p) => sum + score * loadings[p][j], 0);
        const fromFactors = factors.reduce((sum, f, p) => sum + f * run.aligned.fit.loadings[p][j], 0);
        expect(heatmap).toBeCloseTo(fromFactors, 12);
      });
      const rebuilt = loadings[0].map((_, j) => scores.reduce((sum, score, p) => sum + score * loadings[p][j], 0));
      expect(run.dataset.index.reviews[i].reconstruction_r2?.[tiny.fitName])
        .toBeCloseTo(reconstructionR2(run.activations.standardized[i], rebuilt), 12);
    });
  });

  it("emits the factor analysis's explained variance, not the scaled loadings' summed squares", () => {
    const fit = run.dataset.index.metadata.fa_fits[tiny.fitName];
    const expected = run.aligned.fit.explainedVariancePerFactor.slice(0, tiny.pathwayCount);
    expect(fit.explained_variance_per_pathway).toEqual(expected);
    expect(fit.explained_variance_total).toBeCloseTo(expected.reduce((sum, v) => sum + v, 0), 12);
  });

  it("the classifier reproduces the emitted classification from the raw neurons", () => {
    const { coefficients, intercept } = run.model.classifier;
    run.activations.raw.forEach((neurons, i) => {
      const logOdds = neurons.reduce((sum, v, j) => sum + v * coefficients[j], intercept);
      expect(logOdds >= 0 ? 1 : 0).toBe(run.outcomes.classification[i]);
    });
  });

  it("refuses an encoder whose width differs from the emitted neuron count", () => {
    const config = { ...tiny, encoder: { ...tiny.encoder, neuronCount: tiny.activations.neuronCount + 1 } };
    expect(() => generateTrained(config)).toThrow(/encoder\.neuronCount 15 must equal activations\.neuronCount 14/);
  });

  it("refuses a factor analysis of the neurons that didn't converge", () => {
    const real = factorAnalysis.fitFactorAnalysis;
    const spy = jest.spyOn(factorAnalysis, "fitFactorAnalysis")
      .mockImplementation((...args) => ({ ...real(...args), converged: false }));
    try {
      expect(() => generateTrained(tiny)).toThrow(/Factor analysis of the neurons did not converge/);
    } finally {
      spy.mockRestore();
    }
  });
});
