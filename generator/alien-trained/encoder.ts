import { createRng, Rng } from "../alien/rng";
import { EncoderConfig } from "./config-types";

export interface Encoder {
  /** [neuron][input], applied to standardized word shares. */
  weights: number[][];
  biases: number[];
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

/** Adam's running moments for one array of parameters, updated in place with each step's gradient. */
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
 * Trains an autoencoder, inputs -> tanh neurons -> linear decoder back to the inputs, and keeps the
 * encoder. Full-batch Adam on half the squared reconstruction error averaged over the rows, with L2
 * on the weights and inverted dropout on the neurons. Everything random comes from one generator
 * seeded by config.seed, in this order: encoder weights, decoder weights, then each epoch's dropout
 * masks, so the same seed always gives the same encoder.
 */
export function trainEncoder(inputs: number[][], config: EncoderConfig): Encoder {
  const { neuronCount, epochs, learningRate, l2, dropout } = config;
  const inputCount = inputs[0].length;
  const rowCount = inputs.length;
  const rng = createRng(config.seed);

  const encoder: Encoder = {
    weights: randomWeights(rng, neuronCount, inputCount),
    biases: zeros(neuronCount)
  };
  const decoder: Encoder = {
    weights: randomWeights(rng, inputCount, neuronCount),
    biases: zeros(inputCount)
  };

  // One Adam state per parameter array, in the order they are updated.
  const encoderWeightStates = encoder.weights.map(() => new AdamState(inputCount, learningRate));
  const encoderBiasState = new AdamState(neuronCount, learningRate);
  const decoderWeightStates = decoder.weights.map(() => new AdamState(neuronCount, learningRate));
  const decoderBiasState = new AdamState(inputCount, learningRate);

  const keptScale = 1 / (1 - dropout);

  for (let epoch = 1; epoch <= epochs; epoch++) {
    const encoderWeightGradient = zeroMatrix(neuronCount, inputCount);
    const encoderBiasGradient = zeros(neuronCount);
    const decoderWeightGradient = zeroMatrix(inputCount, neuronCount);
    const decoderBiasGradient = zeros(inputCount);

    for (const x of inputs) {
      const neurons = encode(encoder, x);
      const mask = neurons.map(() => (rng.next() < dropout ? 0 : keptScale));
      const active = neurons.map((value, j) => value * mask[j]);

      // Gradient of the loss with respect to each decoder output, and so back to each neuron.
      const neuronGradient = zeros(neuronCount);
      for (let k = 0; k < inputCount; k++) {
        const weights = decoder.weights[k];
        let output = decoder.biases[k];
        for (let j = 0; j < neuronCount; j++) output += weights[j] * active[j];
        const outputGradient = (output - x[k]) / rowCount;
        decoderBiasGradient[k] += outputGradient;
        for (let j = 0; j < neuronCount; j++) {
          decoderWeightGradient[k][j] += outputGradient * active[j];
          neuronGradient[j] += outputGradient * weights[j];
        }
      }

      for (let j = 0; j < neuronCount; j++) {
        // A dropped neuron has mask 0, so its gradient is 0 whatever its tanh derivative is.
        const preActivationGradient = neuronGradient[j] * mask[j] * (1 - neurons[j] * neurons[j]);
        encoderBiasGradient[j] += preActivationGradient;
        for (let i = 0; i < inputCount; i++) encoderWeightGradient[j][i] += preActivationGradient * x[i];
      }
    }

    for (let j = 0; j < neuronCount; j++) {
      for (let i = 0; i < inputCount; i++) encoderWeightGradient[j][i] += l2 * encoder.weights[j][i];
    }
    for (let k = 0; k < inputCount; k++) {
      for (let j = 0; j < neuronCount; j++) decoderWeightGradient[k][j] += l2 * decoder.weights[k][j];
    }

    encoder.weights.forEach((row, j) => encoderWeightStates[j].step(row, encoderWeightGradient[j], epoch));
    encoderBiasState.step(encoder.biases, encoderBiasGradient, epoch);
    decoder.weights.forEach((row, k) => decoderWeightStates[k].step(row, decoderWeightGradient[k], epoch));
    decoderBiasState.step(decoder.biases, decoderBiasGradient, epoch);
  }

  return encoder;
}
