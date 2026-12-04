import { multipleRegression } from "../../src/core/math/regression";
import { createRng } from "../alien/rng";
import { Autoencoder, encode, reconstructionLoss, trainEncoder } from "./encoder";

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

  it("changes with the dropout", () => {
    expect(trainEncoder(inputs, { ...config, dropout: 0 })).not.toEqual(trainEncoder(inputs, config));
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

describe("reconstructionLoss", () => {
  // Three inputs, two neurons, four rows, with one neuron dropped in two of the rows.
  const draw = createRng(5);
  const network: Autoencoder = {
    encoder: {
      weights: [0, 1].map(() => [0, 1, 2].map(() => draw.normal())),
      biases: [0, 1].map(() => draw.normal()),
    },
    decoder: {
      weights: [0, 1, 2].map(() => [0, 1].map(() => draw.normal())),
      biases: [0, 1, 2].map(() => draw.normal()),
    },
  };
  const rows = [0, 1, 2, 3].map(() => [0, 1, 2].map(() => draw.normal()));
  const masks = [[2, 2], [0, 2], [2, 0], [2, 2]];
  const l2 = 0.3;

  it("has the gradient that finite differences of the loss give, for every parameter", () => {
    const { gradient } = reconstructionLoss(network, rows, masks, l2);
    const step = 1e-6;
    const parameters: [number[], number[]][] = [
      ...network.encoder.weights.map((row, j): [number[], number[]] => [row, gradient.encoder.weights[j]]),
      [network.encoder.biases, gradient.encoder.biases],
      ...network.decoder.weights.map((row, k): [number[], number[]] => [row, gradient.decoder.weights[k]]),
      [network.decoder.biases, gradient.decoder.biases],
    ];
    for (const [values, analytic] of parameters) {
      values.forEach((value, q) => {
        values[q] = value + step;
        const above = reconstructionLoss(network, rows, masks, l2).loss;
        values[q] = value - step;
        const below = reconstructionLoss(network, rows, masks, l2).loss;
        values[q] = value;
        expect(analytic[q]).toBeCloseTo((above - below) / (2 * step), 6);
      });
    }
  });

  it("is half the mean squared reconstruction error plus half l2 times the squared weights", () => {
    const zero: Autoencoder = {
      encoder: { weights: [[0, 0, 0], [0, 0, 0]], biases: [0, 0] },
      decoder: { weights: [[0, 0], [0, 0], [0, 0]], biases: [1, 0, 0] },
    };
    // Every output is (1, 0, 0), so the error for a row x is (1 - x0)^2 + x1^2 + x2^2.
    const error = rows.reduce((sum, x) => sum + (1 - x[0]) ** 2 + x[1] ** 2 + x[2] ** 2, 0);
    expect(reconstructionLoss(zero, rows, masks, l2).loss).toBeCloseTo(error / (2 * rows.length), 12);
    zero.encoder.weights[0][0] = 2;
    expect(reconstructionLoss(zero, rows, masks, l2).loss).toBeCloseTo(error / (2 * rows.length) + (l2 / 2) * 4, 12);
  });
});
