import { createRng, Rng } from "../alien/rng";
import { EncoderConfig } from "./config-types";

/** One fully connected layer. */
export interface DenseLayer {
  /** [out][in]: row j holds the weights into unit j. */
  weights: number[][];
  biases: number[];
}

/** The trained encoder: [neuron][input] weights, applied to standardized word shares. */
export type Encoder = DenseLayer;

/** The encoder, and the linear decoder that maps its neurons back to the inputs while it trains. */
export interface Autoencoder {
  encoder: Encoder;
  decoder: DenseLayer;
}

const ADAM_BETA_1 = 0.9;
const ADAM_BETA_2 = 0.999;
const ADAM_EPSILON = 1e-8;

/** tanh(W x + b). */
export function encode(encoder: Encoder, input: number[]): number[] {
  return encoder.weights.map((row, neuron) => {
    let sum = encoder.biases[neuron];
    for (let i = 0; i < row.length; i++) sum += row[i] * input[i];
    return Math.tanh(sum);
  });
}

/** Rows of normal draws scaled by 1 / sqrt(fan-in), drawn row by row. */
function randomWeights(rng: Rng, rows: number, fanIn: number): number[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: fanIn }, () => rng.normal() / Math.sqrt(fanIn)));
}

const zeros = (length: number) => new Array<number>(length).fill(0);
const zeroMatrix = (rows: number, columns: number) => Array.from({ length: rows }, () => zeros(columns));

/**
 * Adam's running moments for one array of parameters, updated in place with each step's gradient.
 * Adam (adaptive moment estimation) is the standard algorithm for training neural networks. The
 * first moment, a running average of the gradient, works like momentum, so one noisy gradient
 * doesn't jerk a weight around. Each step is divided by the square root of the second moment, a
 * running average of the squared gradient, so a parameter whose gradient is usually large takes
 * smaller steps and one whose gradient is small takes larger ones. Both averages start at zero, and
 * the corrections in `step` make up for that in the first epochs.
 */
class AdamState {
  private firstMoment: number[];
  private secondMoment: number[];

  constructor(size: number, private learningRate: number) {
    this.firstMoment = zeros(size);
    this.secondMoment = zeros(size);
  }

  step(parameters: number[], gradient: number[], epoch: number) {
    const firstCorrection = 1 - ADAM_BETA_1 ** epoch;
    const secondCorrection = 1 - ADAM_BETA_2 ** epoch;
    for (let q = 0; q < parameters.length; q++) {
      this.firstMoment[q] = ADAM_BETA_1 * this.firstMoment[q] + (1 - ADAM_BETA_1) * gradient[q];
      this.secondMoment[q] = ADAM_BETA_2 * this.secondMoment[q] + (1 - ADAM_BETA_2) * gradient[q] * gradient[q];
      parameters[q] -= this.learningRate * (this.firstMoment[q] / firstCorrection) /
        (Math.sqrt(this.secondMoment[q] / secondCorrection) + ADAM_EPSILON);
    }
  }
}

/**
 * Half the squared reconstruction error averaged over the rows, plus `l2` / 2 times the sum of every
 * squared weight (not the biases), and its gradient for each parameter. masks[r][j] multiplies neuron
 * j's output for row r: 0 for a dropped neuron, 1 / (1 - dropout) for a kept one.
 */
export function reconstructionLoss(
  network: Autoencoder, inputs: number[][], masks: number[][], l2: number,
): { loss: number; gradient: Autoencoder } {
  const { encoder, decoder } = network;
  const neuronCount = encoder.weights.length;
  const inputCount = inputs[0].length;
  const rowCount = inputs.length;
  const gradient: Autoencoder = {
    encoder: { weights: zeroMatrix(neuronCount, inputCount), biases: zeros(neuronCount) },
    decoder: { weights: zeroMatrix(inputCount, neuronCount), biases: zeros(inputCount) },
  };
  let loss = 0;

  inputs.forEach((x, row) => {
    const neurons = encode(encoder, x);
    const mask = masks[row];
    const active = neurons.map((value, j) => value * mask[j]);

    // Gradient of the loss with respect to each decoder output, and so back to each neuron.
    const neuronGradient = zeros(neuronCount);
    for (let k = 0; k < inputCount; k++) {
      const weights = decoder.weights[k];
      let output = decoder.biases[k];
      for (let j = 0; j < neuronCount; j++) output += weights[j] * active[j];
      loss += (output - x[k]) ** 2 / (2 * rowCount);
      const outputGradient = (output - x[k]) / rowCount;
      gradient.decoder.biases[k] += outputGradient;
      for (let j = 0; j < neuronCount; j++) {
        gradient.decoder.weights[k][j] += outputGradient * active[j];
        neuronGradient[j] += outputGradient * weights[j];
      }
    }

    for (let j = 0; j < neuronCount; j++) {
      // A dropped neuron has mask 0, so its gradient is 0 whatever its tanh derivative is.
      const preActivationGradient = neuronGradient[j] * mask[j] * (1 - neurons[j] * neurons[j]);
      gradient.encoder.biases[j] += preActivationGradient;
      for (let i = 0; i < inputCount; i++) gradient.encoder.weights[j][i] += preActivationGradient * x[i];
    }
  });

  for (const [layer, layerGradient] of [[encoder, gradient.encoder], [decoder, gradient.decoder]] as const) {
    layer.weights.forEach((row, j) => row.forEach((weight, i) => {
      loss += (l2 / 2) * weight * weight;
      layerGradient.weights[j][i] += l2 * weight;
    }));
  }
  return { loss, gradient };
}

/**
 * Trains an autoencoder, inputs -> tanh neurons -> linear decoder back to the inputs, and keeps the
 * encoder. Full-batch Adam on `reconstructionLoss`, with inverted dropout on the neurons. Everything
 * random comes from one generator seeded by config.seed, in this order: encoder weights, decoder
 * weights, then each epoch's dropout masks, row by row, so the same seed always gives the same encoder.
 */
export function trainEncoder(inputs: number[][], config: EncoderConfig): Encoder {
  const { neuronCount, epochs, learningRate, l2, dropout } = config;
  const inputCount = inputs[0].length;
  const rng = createRng(config.seed);

  const encoder: Encoder = {
    weights: randomWeights(rng, neuronCount, inputCount),
    biases: zeros(neuronCount),
  };
  const decoder: DenseLayer = {
    weights: randomWeights(rng, inputCount, neuronCount),
    biases: zeros(inputCount),
  };

  // One Adam state per parameter array, in the order they are updated.
  const encoderWeightStates = encoder.weights.map(() => new AdamState(inputCount, learningRate));
  const encoderBiasState = new AdamState(neuronCount, learningRate);
  const decoderWeightStates = decoder.weights.map(() => new AdamState(neuronCount, learningRate));
  const decoderBiasState = new AdamState(inputCount, learningRate);

  const keptScale = 1 / (1 - dropout);

  for (let epoch = 1; epoch <= epochs; epoch++) {
    const masks = inputs.map(() => encoder.biases.map(() => (rng.next() < dropout ? 0 : keptScale)));
    const { gradient } = reconstructionLoss({ encoder, decoder }, inputs, masks, l2);

    encoder.weights.forEach((row, j) => encoderWeightStates[j].step(row, gradient.encoder.weights[j], epoch));
    encoderBiasState.step(encoder.biases, gradient.encoder.biases, epoch);
    decoder.weights.forEach((row, k) => decoderWeightStates[k].step(row, gradient.decoder.weights[k], epoch));
    decoderBiasState.step(decoder.biases, gradient.decoder.biases, epoch);
  }

  return encoder;
}
