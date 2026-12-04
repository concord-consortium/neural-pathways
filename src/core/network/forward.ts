import { messageWords } from "../message-text";
import { Network } from "./network";

export interface ForwardPass {
  /** The network's input in vocabulary order: word counts, or word shares when the network takes shares. */
  input: number[];
  /** Each layer's output, in layer order. The last is the logits. */
  layers: number[][];
}

/** How many times each vocabulary word appears in `text`, in vocabulary order. Other words are ignored. */
export function wordCounts(vocabulary: readonly string[], text: string): number[] {
  const counts = new Map<string, number>();
  for (const word of messageWords(text)) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return vocabulary.map(word => counts.get(word) ?? 0);
}

/**
 * Each vocabulary word's count in `text` divided by the total count of vocabulary words in `text`;
 * all zeros when there are none.
 */
export function wordShares(vocabulary: readonly string[], text: string): number[] {
  const counts = wordCounts(vocabulary, text);
  const total = counts.reduce((sum, count) => sum + count, 0);
  return total === 0 ? counts : counts.map(count => count / total);
}

/** Runs `text` through the network, fed its `wordCounts`, or its `wordShares` when the network takes shares. */
export function forward(network: Network, text: string): ForwardPass {
  const input = network.input === "shares"
    ? wordShares(network.vocabulary, text)
    : wordCounts(network.vocabulary, text);
  const layers: number[][] = [];
  let previous: number[] = input;
  for (const layer of network.layers) {
    const inputs = previous;
    const values = layer.weights.map((row, j) => {
      let sum = layer.biases[j];
      for (let i = 0; i < inputs.length; i++) {
        sum += inputs[i] * row[i];
      }
      return layer.activation === "tanh" ? Math.tanh(sum) : sum;
    });
    layers.push(values);
    previous = values;
  }
  return { input, layers };
}

/** The class with the largest logit; the first on a tie. */
export function predictedClass(pass: ForwardPass): number {
  const logits = pass.layers[pass.layers.length - 1];
  let best = 0;
  for (let i = 1; i < logits.length; i++) {
    if (logits[i] > logits[best]) {
      best = i;
    }
  }
  return best;
}
