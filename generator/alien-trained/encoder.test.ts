import { multipleRegression } from "../../src/core/math/regression";
import { createRng } from "../alien/rng";
import { encode, trainEncoder } from "./encoder";

// 200 rows of 6 columns: columns 0-2 follow the first latent normal, columns 3-5 the second, each
// with a little noise, then standardized.
const rng = createRng(11);
const latents = Array.from({ length: 200 }, () => [rng.normal(), rng.normal()]);
const raw = latents.map(([a, b]) => [a, a, a, b, b, b].map(v => v + 0.3 * rng.normal()));
const standardize = (column: number[]) => {
  const mean = column.reduce((sum, v) => sum + v, 0) / column.length;
  const sd = Math.sqrt(column.reduce((sum, v) => sum + (v - mean) ** 2, 0) / column.length);
  return column.map(v => (v - mean) / sd);
};
const columns = [0, 1, 2, 3, 4, 5].map(j => standardize(raw.map(row => row[j])));
const inputs = raw.map((_, i) => columns.map(column => column[i]));

describe("trainEncoder", () => {
  const config = { seed: 3, neuronCount: 4, epochs: 300, learningRate: 0.01, l2: 0.001, dropout: 0.5 };

  it("is deterministic from the seed", () => {
    expect(trainEncoder(inputs, config)).toEqual(trainEncoder(inputs, config));
  });

  it("changes with the seed", () => {
    expect(trainEncoder(inputs, { ...config, seed: 4 })).not.toEqual(trainEncoder(inputs, config));
  });

  it("has a weight for every neuron and input, and a bias for every neuron", () => {
    const encoder = trainEncoder(inputs, config);
    expect(encoder.weights).toHaveLength(4);
    encoder.weights.forEach(row => expect(row).toHaveLength(6));
    expect(encoder.biases).toHaveLength(4);
  });

  it("gives neurons that carry both latent factors", () => {
    const encoder = trainEncoder(inputs, config);
    const neurons = inputs.map(x => encode(encoder, x));
    [0, 1].forEach(factor => {
      const fit = multipleRegression(neurons, latents.map(latent => latent[factor]));
      expect(fit?.rSquared).toBeGreaterThan(0.64);
    });
  });

  it("encodes with tanh", () => {
    expect(encode({ weights: [[2, 0]], biases: [0.5] }, [1, 9])).toEqual([Math.tanh(2.5)]);
  });
});
