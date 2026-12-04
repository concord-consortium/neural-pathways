import { Network } from "../../src/core/network/network";
import { ModelLayer } from "../../src/core/types/s3-data";

/**
 * What is wrong with a dataset's layer description, one sentence each; empty when it is sound.
 * With a network, the layers must be the network's shape: its vocabulary, then each weight layer's
 * row count. The layers with an activation offset must cover the recorded activation vector,
 * 0 … neuronCount − 1, each neuron once.
 */
export function layerProblems(layers: readonly ModelLayer[], neuronCount: number, network?: Network): string[] {
  const problems: string[] = [];
  if (layers.length === 0) return ["the description has no layers"];
  layers.forEach((layer, i) => {
    if (!Number.isInteger(layer.size) || layer.size < 1) {
      problems.push(`layer ${i} (${layer.name}) has size ${layer.size}, not a whole number of at least 1`);
    }
  });

  if (network) {
    const sizes = [network.vocabulary.length, ...network.layers.map(layer => layer.weights.length)];
    if (layers.length !== sizes.length) {
      problems.push(`the description has ${layers.length} layers, but the network has ${sizes.length}`);
    } else {
      layers.forEach((layer, i) => {
        if (layer.size !== sizes[i]) {
          problems.push(`layer ${i} (${layer.name}) has size ${layer.size}, but the network's has ${sizes[i]}`);
        }
      });
    }
  }

  const recorded = layers
    .filter(layer => layer.activation_offset !== undefined)
    .sort((a, b) => (a.activation_offset as number) - (b.activation_offset as number));
  let next = 0;
  for (const layer of recorded) {
    const offset = layer.activation_offset as number;
    if (offset > next) problems.push(`activations ${next}–${offset - 1} belong to no layer`);
    if (offset < next) problems.push(`layer ${layer.name} starts at ${offset}, inside the layer before it`);
    next = Math.max(next, offset + layer.size);
  }
  if (next < neuronCount) problems.push(`activations ${next}–${neuronCount - 1} belong to no layer`);
  if (next > neuronCount) problems.push(`the layers reach activation ${next - 1}, past the last, ${neuronCount - 1}`);
  return problems;
}
