import { Network } from "../../../core/network/network";
import { ModelLayer } from "../../../core/types/s3-data";
import { activationRange, layoutNetwork, weightThresholds, weightsFit } from "./network-layout";

const yelp: ModelLayer[] = [
  { name: "CLS embedding", size: 768, group: "DistilBERT", activation_offset: 0 },
  { name: "Hidden 1", size: 6, group: "Classifier", activation_offset: 768 },
  { name: "Hidden 2", size: 6, group: "Classifier", activation_offset: 774 },
  { name: "Output", size: 2, group: "Classifier" },
];

// 3 → 2 → 1. The first gap's weights are 1…6 in size, the second's 10 and 20.
const net: Network = {
  vocabulary: ["a", "b", "c"],
  layers: [
    { weights: [[1, -2, 3], [-4, 5, 6]], biases: [0, 0], activation: "tanh" },
    { weights: [[10, -20]], biases: [0], activation: "linear" },
  ],
};

describe("layoutNetwork", () => {
  it("places one column per layer, left to right, with a position for every neuron", () => {
    const { columns } = layoutNetwork(yelp);
    expect(columns.map(c => c.neurons.length)).toEqual([768, 6, 6, 2]);
    for (let i = 1; i < columns.length; i++) expect(columns[i].left).toBeGreaterThan(columns[i - 1].right);
  });

  it("grids a layer of more than 30 neurons, about square, and stacks 30 or fewer", () => {
    const [cls, hidden] = layoutNetwork(yelp).columns;
    expect(cls.gridded).toBe(true);
    expect(new Set(cls.neurons.map(n => n.x)).size).toBe(28);
    expect(new Set(cls.neurons.map(n => n.y)).size).toBe(28);
    expect(hidden.gridded).toBe(false);
    expect(new Set(hidden.neurons.map(n => n.x)).size).toBe(1);
    expect(layoutNetwork([{ name: "Input words", size: 30 }]).columns[0].gridded).toBe(false);
    expect(layoutNetwork([{ name: "Input words", size: 31 }]).columns[0].gridded).toBe(true);
  });

  it("keeps every neuron inside its column's drawn extent", () => {
    for (const column of layoutNetwork(yelp).columns) {
      for (const { x, y } of column.neurons) {
        expect(x - column.radius).toBeGreaterThanOrEqual(column.left);
        expect(x + column.radius).toBeLessThanOrEqual(column.right);
        expect(y - column.radius).toBeGreaterThanOrEqual(column.top);
        expect(y + column.radius).toBeLessThanOrEqual(column.bottom);
      }
    }
  });

  it("boxes neighboring layers of one group together", () => {
    const { groups, columns } = layoutNetwork(yelp);
    expect(groups.map(g => g.name)).toEqual(["DistilBERT", "Classifier"]);
    expect(groups[1].x).toBeLessThan(columns[1].left);
    expect(groups[1].x + groups[1].width).toBeGreaterThan(columns[3].right);
    expect(groups[0].x + groups[0].width).toBeLessThan(groups[1].x);
  });

  it("boxes a group's layers separately when another layer comes between them", () => {
    const split: ModelLayer[] = [
      { name: "a", size: 2, group: "A" }, { name: "b", size: 2 }, { name: "c", size: 2, group: "A" },
    ];
    expect(layoutNetwork(split).groups.map(g => g.name)).toEqual(["A", "A"]);
  });

  it("makes room for every column, group box and label", () => {
    const { width, height, columns, groups } = layoutNetwork(yelp);
    expect(width).toBeGreaterThanOrEqual(Math.max(...groups.map(g => g.x + g.width), ...columns.map(c => c.right)));
    expect(height).toBeGreaterThan(Math.max(...columns.map(c => c.labelY)));
    expect(Math.min(...groups.map(g => g.x), ...groups.map(g => g.y))).toBeGreaterThanOrEqual(0);
    for (const column of columns) {
      expect(column.labelY).toBeGreaterThan(Math.max(...groups.map(g => g.y + g.height)));
    }
  });
});

describe("activationRange", () => {
  it("names the recorded range", () => {
    expect(activationRange(yelp[1])).toBe("activations 768–773");
    expect(activationRange({ name: "x", size: 1, activation_offset: 5 })).toBe("activation 5");
    expect(activationRange({ name: "x", size: 2, activation_offset: 5 })).toBe("activations 5–6");
  });

  it("is null for a layer that isn't recorded", () => {
    expect(activationRange(yelp[3])).toBeNull();
  });
});

describe("weightsFit", () => {
  it("fits a description of the network's shape", () => {
    expect(weightsFit([{ name: "i", size: 3 }, { name: "h", size: 2 }, { name: "o", size: 1 }], net)).toBe(true);
  });

  it("doesn't fit a network whose weight rows don't match the layer before", () => {
    // A word trimmed from the vocabulary and the description, but not from the weights.
    const trimmed = { ...net, vocabulary: ["a", "b"] };
    expect(weightsFit([{ name: "i", size: 2 }, { name: "h", size: 2 }, { name: "o", size: 1 }], trimmed)).toBe(false);
  });

  it("doesn't fit a description with a different size or layer count", () => {
    expect(weightsFit([{ name: "i", size: 3 }, { name: "h", size: 3 }, { name: "o", size: 1 }], net)).toBe(false);
    expect(weightsFit([{ name: "i", size: 3 }, { name: "h", size: 2 }], net)).toBe(false);
  });
});

describe("weightThresholds", () => {
  it("cuts each gap's thresholds from that gap's own |weights|", () => {
    expect(weightThresholds(net)).toEqual([[3, 5], [10, 20]]);
  });
});
