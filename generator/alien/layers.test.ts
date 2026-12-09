import { Network } from "../../src/core/network/network";
import { ModelLayer } from "../../src/core/types/s3-data";
import { constructedLayers, layerProblems } from "./layers";

// 3 words → 2 → 1, with the 2 recorded.
const network: Network = {
  vocabulary: ["a", "b", "c"],
  layers: [
    { weights: [[0, 0, 0], [0, 0, 0]], biases: [0, 0], activation: "tanh" },
    { weights: [[0, 0]], biases: [0], activation: "linear" },
  ],
};
const sound: ModelLayer[] = [
  { name: "Input words", size: 3 },
  { name: "Encoder", size: 2, activation_offset: 0 },
  { name: "Output", size: 1 },
];

describe("layerProblems", () => {
  it("finds nothing wrong with a sound description", () => {
    expect(layerProblems(sound, 2, network)).toEqual([]);
  });

  it("needs no network", () => {
    expect(layerProblems([{ name: "Constructed neurons", size: 14, activation_offset: 0 }], 14)).toEqual([]);
  });

  it("reports a size that differs from the network's", () => {
    const wrong = [sound[0], { ...sound[1], size: 3 }, sound[2]];
    expect(layerProblems(wrong, 3, network).join(" ")).toMatch(/layer 1 .*3.*network.*2/);
  });

  it("reports an input size that differs from the network's vocabulary", () => {
    const wrong = [{ ...sound[0], size: 4 }, sound[1], sound[2]];
    expect(layerProblems(wrong, 2, network).join(" ")).toMatch(/layer 0 .*4.*network.*3/);
  });

  it("reports a layer count that differs from the network's", () => {
    expect(layerProblems(sound.slice(0, 2), 2, network).join(" ")).toMatch(/2 layers.*network.*3/);
  });

  it("reports a gap in the recorded neurons", () => {
    expect(layerProblems([{ name: "A", size: 2, activation_offset: 0 }], 3))
      .toEqual(["activations 2–2 belong to no layer"]);
  });

  it("reports a gap between two recorded layers", () => {
    const apart: ModelLayer[] = [
      { name: "A", size: 2, activation_offset: 0 }, { name: "B", size: 2, activation_offset: 3 },
    ];
    expect(layerProblems(apart, 5)).toEqual(["activations 2–2 belong to no layer"]);
  });

  it("reports a recorded layer inside an earlier one, and still finds the end of the earlier one", () => {
    const inside: ModelLayer[] = [
      { name: "A", size: 4, activation_offset: 0 }, { name: "B", size: 1, activation_offset: 1 },
    ];
    expect(layerProblems(inside, 4)).toEqual(["layer B starts at 1, inside the layer before it"]);
  });

  it("reports recorded layers out of list order", () => {
    const swapped: ModelLayer[] = [
      { name: "B", size: 2, activation_offset: 2 }, { name: "A", size: 2, activation_offset: 0 },
    ];
    expect(layerProblems(swapped, 4)).toEqual(["the recorded layers are out of order: layer A starts at 0, before B"]);
  });

  it.each([NaN, -1, 0.5, null])("reports an activation offset of %p", offset => {
    const layers = [{ name: "A", size: 2, activation_offset: offset as number }];
    expect(layerProblems(layers, 2)).toEqual([`layer 0 (A) starts at ${offset}, not a whole number of at least 0`]);
  });

  it("reports a layer with no name", () => {
    const layers = [{ size: 2, activation_offset: 0 } as ModelLayer];
    expect(layerProblems(layers, 2)).toEqual(["layer 0 has no name"]);
  });

  it("reports recorded neurons that overlap", () => {
    const overlapping: ModelLayer[] = [
      { name: "A", size: 2, activation_offset: 0 }, { name: "B", size: 2, activation_offset: 1 },
    ];
    expect(layerProblems(overlapping, 3)).not.toEqual([]);
  });

  it("reports a layer that runs past the activation vector", () => {
    expect(layerProblems([{ name: "A", size: 4, activation_offset: 0 }], 3)).not.toEqual([]);
  });

  it("reports an empty description", () => {
    expect(layerProblems([], 0)).not.toEqual([]);
  });

  it("reports a size below 1", () => {
    expect(layerProblems([{ name: "A", size: 0 }], 0)).not.toEqual([]);
  });

  it("reports a size that isn't a whole number", () => {
    expect(layerProblems([{ name: "A", size: 1.5 }, { name: "B", size: 2, activation_offset: 0 }], 2))
      .toEqual(["layer 0 (A) has size 1.5, not a whole number of at least 1"]);
  });
});

describe("constructedLayers", () => {
  it("is one layer of constructed neurons without a network", () => {
    expect(constructedLayers(14)).toEqual([{ name: "Constructed neurons", size: 14, activation_offset: 0 }]);
  });

  it("follows the network, with the hidden layers after the embedding tracking the neurons in order", () => {
    // 30 → 10 → 8 → 6 → 2, the alien3 shape.
    const sized = (rows: number, cols: number) => ({
      weights: Array.from({ length: rows }, () => new Array<number>(cols).fill(0)),
      biases: new Array<number>(rows).fill(0), activation: "tanh" as const,
    });
    const net: Network = {
      vocabulary: Array.from({ length: 30 }, (_, i) => `w${i}`),
      layers: [sized(10, 30), sized(8, 10), sized(6, 8), sized(2, 6)],
    };
    expect(constructedLayers(14, net)).toEqual([
      { name: "Input words", size: 30 },
      { name: "Embedding", size: 10 },
      { name: "Hidden 1", size: 8, activation_offset: 0 },
      { name: "Hidden 2", size: 6, activation_offset: 8 },
      { name: "Output", size: 2 },
    ]);
  });
});
