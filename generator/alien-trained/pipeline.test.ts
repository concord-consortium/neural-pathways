import { threePathwayConfig } from "../alien-config";
import * as factorAnalysis from "../alien/factor-analysis";
import { generate } from "../alien/pipeline";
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
