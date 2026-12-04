import { Network } from "../../src/core/network/network";
import { ModelLayer } from "../../src/core/types/s3-data";
import { layerProblems } from "./layers";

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
    expect(layerProblems([{ name: "A", size: 2, activation_offset: 0 }], 3).join(" ")).toMatch(/2/);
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
});
