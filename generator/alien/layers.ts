import { Network } from "../../src/core/network/network";
import { ModelLayer } from "../../src/core/types/s3-data";

/**
 * What is wrong with a dataset's layer description, one sentence each; empty when it is sound.
 * With a network, the layers must be the network's shape: its vocabulary, then each weight layer's
 * row count. The layers with an activation offset must cover the recorded activation vector,
 * 0 … neuronCount − 1, each neuron once, in list order.
 */
export function layerProblems(layers: readonly ModelLayer[], neuronCount: number, network?: Network): string[] {
  const problems: string[] = [];
  if (layers.length === 0) return ["the description has no layers"];
  layers.forEach((layer, i) => {
    if (typeof layer.name !== "string" || layer.name === "") problems.push(`layer ${i} has no name`);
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

  const recorded = layers.flatMap((layer, i) => (layer.activation_offset === undefined ? [] : [{ layer, i }]));
  const misplaced = recorded.filter(({ layer }) => {
    const offset = layer.activation_offset;
    return !Number.isInteger(offset) || (offset as number) < 0;
  });
  for (const { layer, i } of misplaced) {
    problems.push(`layer ${i} (${layer.name}) starts at ${layer.activation_offset}, not a whole number of at least 0`);
  }
  if (misplaced.length > 0) return problems;

  const offsets = recorded.map(({ layer }) => layer.activation_offset as number);
  const outOfOrder = recorded.findIndex((_, k) => k > 0 && offsets[k] < offsets[k - 1]);
  if (outOfOrder > 0) {
    const { name } = recorded[outOfOrder].layer;
    const before = recorded[outOfOrder - 1].layer.name;
    const start = offsets[outOfOrder];
    problems.push(`the recorded layers are out of order: layer ${name} starts at ${start}, before ${before}`);
    return problems;
  }

  let next = 0;
  for (const { layer } of recorded) {
    const offset = layer.activation_offset as number;
    if (offset > next) problems.push(`activations ${next}–${offset - 1} belong to no layer`);
    if (offset < next) problems.push(`layer ${layer.name} starts at ${offset}, inside the layer before it`);
    next = Math.max(next, offset + layer.size);
  }
  if (next < neuronCount) problems.push(`activations ${next}–${neuronCount - 1} belong to no layer`);
  if (next > neuronCount) problems.push(`the layers reach activation ${next - 1}, past the last, ${neuronCount - 1}`);
  return problems;
}

/**
 * The constructed datasets' layer description. Without a network there are only the constructed
 * neurons, all recorded. With one, the first hidden layer is an embedding, and the hidden layers
 * after it track the authored neurons in order (see `network` in generator/alien-config.ts), so
 * their offsets mark which recorded values each approximates.
 */
export function constructedLayers(neuronCount: number, network?: Network): ModelLayer[] {
  if (!network) return [{ name: "Constructed neurons", size: neuronCount, activation_offset: 0 }];
  const sizes = network.layers.map(layer => layer.weights.length);
  const tracking = sizes.slice(1, -1);
  let offset = 0;
  return [
    { name: "Input words", size: network.vocabulary.length },
    { name: "Embedding", size: sizes[0] },
    ...tracking.map((size, i) => {
      const layer = { name: `Hidden ${i + 1}`, size, activation_offset: offset };
      offset += size;
      return layer;
    }),
    { name: "Output", size: sizes[sizes.length - 1] },
  ];
}
