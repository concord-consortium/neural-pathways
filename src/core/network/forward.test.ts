import { forward, predictedClass, wordCounts, wordShares } from "./forward";
import { Network } from "./network";
import { fixtureNetwork } from "./__fixtures__/alien3-network";
import fixture from "./__fixtures__/alien3-messages.json";

const messages = fixture.messages;

describe("wordCounts", () => {
  it("counts each vocabulary word, in vocabulary order", () => {
    expect(wordCounts(["b", "a", "c"], "a b a\na")).toEqual([1, 3, 0]);
  });

  it("ignores words outside the vocabulary and splits on any whitespace", () => {
    expect(wordCounts(["a", "b"], "a\tzzz   b\nzzz a")).toEqual([2, 1]);
  });
});

describe("wordShares", () => {
  it("divides each count by the number of vocabulary words in the text", () => {
    expect(wordShares(["a", "b", "c"], "a b a")).toEqual([2 / 3, 1 / 3, 0]);
  });
  it("is all zeros for a text with no vocabulary words", () => {
    expect(wordShares(["a", "b"], "zz qq")).toEqual([0, 0]);
  });
});

describe("forward with input shares", () => {
  const network: Network = {
    vocabulary: ["a", "b"], input: "shares",
    layers: [{ weights: [[1, 0]], biases: [0], activation: "linear" }],
  };
  it("feeds word shares", () => {
    expect(forward(network, "a b b b").input).toEqual([0.25, 0.75]);
    expect(forward(network, "a b b b").layers[0]).toEqual([0.25]);
  });
  it("still feeds counts when input is absent", () => {
    const { input, ...counts } = network;
    expect(forward(counts, "a b b b").input).toEqual([1, 3]);
    expect(forward({ ...network, input: "counts" }, "a b b b").input).toEqual([1, 3]);
  });
  it("throws on an input the network format doesn't define, as JSON could hold", () => {
    const misspelled = JSON.parse(JSON.stringify({ ...network, input: "share" })) as Network;
    expect(() => forward(misspelled, "a b")).toThrow('Unknown network input "share"');
  });
});

describe("forward", () => {
  it("returns word counts and one array per layer", () => {
    const pass = forward(fixtureNetwork, messages[0].text);
    expect(pass.input).toEqual(wordCounts(fixtureNetwork.vocabulary, messages[0].text));
    expect(pass.layers.map(layer => layer.length)).toEqual([10, 8, 6, 2]);
  });

  it("feeds a repeated word its count", () => {
    const { input } = forward(fixtureNetwork, "hakku hakku tovril hakku");
    expect(input[fixtureNetwork.vocabulary.indexOf("hakku")]).toBe(3);
    expect(input[fixtureNetwork.vocabulary.indexOf("tovril")]).toBe(1);
    expect(input.reduce((sum, x) => sum + x, 0)).toBe(4);
  });

  it.each(messages)("predicts the model's class for $id", ({ text, classification }) => {
    expect(predictedClass(forward(fixtureNetwork, text))).toBe(classification);
  });

  it.each(messages)("wins by the classification margin for $id", ({ text, classification }) => {
    const { layers } = forward(fixtureNetwork, text);
    const logits = layers[layers.length - 1];
    expect(logits[classification] - logits[1 - classification]).toBeGreaterThanOrEqual(0.1);
  });
});

describe("predictedClass", () => {
  it("picks the larger logit", () => {
    expect(predictedClass({ input: [], layers: [[0.3, -2]] })).toBe(0);
    expect(predictedClass({ input: [], layers: [[-1, 0.5]] })).toBe(1);
  });

  it("picks the first class on a tie", () => {
    expect(predictedClass({ input: [], layers: [[0.5, 0.5]] })).toBe(0);
  });
});
