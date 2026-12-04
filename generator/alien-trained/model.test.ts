import { factorScores, FactorAnalysisFit } from "../alien/factor-analysis";
import { pearson } from "../../src/core/math/statistics";
import { forward, wordShares } from "../../src/core/network/forward";
import {
  alignFactors, factorScoresFor, linearPredictorFor, neuronsFor, pathwayScoresFor, standardizeInput, toNetwork,
  trainedLayers,
  TrainedModel,
} from "./model";

// Six rows of two standardized neurons; authored pathway 0 follows neuron 1 and pathway 1 follows neuron 0.
const z = [[1, -1], [-1, 1], [2, 0.5], [-2, -0.5], [0.5, 2], [-0.5, -2]];
const authored = z.map(([a, b]) => [b, a]);
const makeFit = (loadings: number[][]): FactorAnalysisFit => ({
  loadings,
  noiseVariance: [0.5, 0.8],
  mean: [0, 0],
  explainedVariancePerFactor: loadings.map((_, q) => 0.1 * (q + 1)),
  explainedVarianceTotal: 0.3,
  iterations: 1,
  converged: true,
});
const column = (rows: number[][], j: number) => rows.map(row => row[j]);

describe("alignFactors", () => {
  // Factor 0 loads negatively on neuron 0 (which tracks pathway 1); factor 1 loads on neuron 1 (pathway 0).
  const fit = makeFit([[-1, 0.1], [0.1, 1]]);

  it("puts factors in authored order with positive correlation", () => {
    const aligned = alignFactors(fit, z, authored);
    expect(aligned.factorFor).toEqual([1, 0]);
    const scores = factorScores(z, aligned.fit);
    expect(pearson(column(scores, 1), column(authored, 1)).r).toBeGreaterThan(0);
    expect(pearson(column(scores, 0), column(authored, 0)).r).toBeGreaterThan(0);
    aligned.scoreR.forEach(r => expect(r).toBeGreaterThan(0.5));
  });

  it("permutes the fit's per-factor fields with the loadings", () => {
    const aligned = alignFactors(fit, z, authored);
    expect(aligned.fit.loadings).toEqual([[0.1, 1], [1, -0.1]]);
    expect(aligned.fit.explainedVariancePerFactor).toEqual([0.2, 0.1]);
    expect(aligned.fit.noiseVariance).toEqual(fit.noiseVariance);
  });

  it("never gives two pathways the same factor", () => {
    // Factor 0 correlates best with both authored pathways.
    const mixed = makeFit([[1, 1], [0, 0.2]]);
    const both = z.map(([a, b]) => [a + b, a + b + 0.1 * a]);
    const aligned = alignFactors(mixed, z, both);
    expect(new Set(aligned.factorFor).size).toBe(2);
  });
});

describe("model helpers", () => {
  const model: TrainedModel = {
    vocabulary: ["a", "b", "c"],
    inputMean: [0.2, 0.5, 0.3],
    inputSd: [0.1, 0.4, 0.25],
    encoder: { weights: [[0.5, -1, 0.3], [-0.2, 0.4, 0.8]], biases: [0.1, -0.3] },
    neuronMean: [0.05, -0.1],
    neuronSd: [0.4, 0.6],
    pathwayFit: makeFit([[1, -0.5]]),
    pathwayScoreMean: [0.3],
    pathwayScoreSd: [0.8],
    classifier: { coefficients: [1.5, -0.7], intercept: 0.2 },
  };
  const text = "a b b c";
  const shares = wordShares(model.vocabulary, text);

  it("standardizes shares with the input mean and sd", () => {
    expect(standardizeInput(model, [0.2, 0.9, 0.3])).toEqual([0, 1, 0]);
  });

  it("computes the linear predictor on the raw neurons", () => {
    const [n0, n1] = neuronsFor(model, shares);
    expect(linearPredictorFor(model, shares)).toBeCloseTo(1.5 * n0 - 0.7 * n1 + 0.2, 12);
  });

  it("takes factor scores from the standardized neurons", () => {
    const neurons = neuronsFor(model, shares);
    const standardized = neurons.map((v, j) => (v - model.neuronMean[j]) / model.neuronSd[j]);
    expect(factorScoresFor(model, shares)).toEqual(factorScores([standardized], model.pathwayFit)[0]);
  });

  it("standardizes the factor scores with the pathway score mean and sd", () => {
    const [factor] = factorScoresFor(model, shares);
    expect(pathwayScoresFor(model, shares)[0]).toBeCloseTo((factor - 0.3) / 0.8, 12);
  });

  describe("toNetwork", () => {
    it("reproduces the model's neurons in its first layer", () => {
      const pass = forward(toNetwork(model), text);
      const expected = neuronsFor(model, shares);
      pass.layers[0].forEach((v, j) => expect(v).toBeCloseTo(expected[j], 12));
    });

    it("puts the classifier's log-odds in approach minus wait", () => {
      const [wait, approach] = forward(toNetwork(model), text).layers[1];
      expect(approach - wait).toBeCloseTo(linearPredictorFor(model, shares), 12);
    });

    it("splits the log-odds evenly around zero", () => {
      const [wait, approach] = forward(toNetwork(model), text).layers[1];
      expect(approach + wait).toBeCloseTo(0, 12);
    });

    it("declares word shares as its input", () => {
      expect(toNetwork(model).input).toBe("shares");
    });
  });

  describe("trainedLayers", () => {
    it("describes the trained network's layers, with the encoder recorded", () => {
      const network = toNetwork(model);
      expect(trainedLayers(network)).toEqual([
        { name: "Input words", size: network.vocabulary.length },
        { name: "Encoder", size: network.layers[0].weights.length, activation_offset: 0 },
        { name: "Output", size: 2 },
      ]);
    });

    it("refuses a network that isn't an encoder then a classifier", () => {
      const network = toNetwork(model);
      expect(() => trainedLayers({ ...network, layers: network.layers.slice(0, 1) })).toThrow(/2 layers/);
    });
  });
});
