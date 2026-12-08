import { Network, networkSizes } from "./network";

describe("networkSizes", () => {
  it("is the vocabulary's length, then each layer's unit count, input to output", () => {
    const network: Network = {
      vocabulary: ["a", "b", "c"],
      layers: [
        { weights: [[1, 2, 3], [4, 5, 6]], biases: [0, 0], activation: "tanh" },
        { weights: [[1, 2]], biases: [0], activation: "linear" },
      ],
    };
    expect(networkSizes(network)).toEqual([3, 2, 1]);
  });
});
