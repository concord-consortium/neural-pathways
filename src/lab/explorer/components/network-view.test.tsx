import React from "react";
import { render, screen } from "@testing-library/react";
import { signColor } from "../../../core/colors";
import { Network } from "../../../core/network/network";
import { magnitudeBand } from "../../../core/network/network-scales";
import { ModelLayer } from "../../../core/types/s3-data";
import { layoutNetwork, weightThresholds } from "../utils/network-layout";
import { NetworkView } from "./network-view";

const EMPTY = "This dataset doesn't describe its network.";

const yelp: ModelLayer[] = [
  { name: "CLS embedding", size: 768, group: "DistilBERT", activation_offset: 0 },
  { name: "Hidden 1", size: 6, group: "Classifier", activation_offset: 768 },
  { name: "Hidden 2", size: 6, group: "Classifier", activation_offset: 774 },
  { name: "Output", size: 2, group: "Classifier" },
];

// 3 → 2 → 1, which `small` describes.
const net: Network = {
  vocabulary: ["a", "b", "c"],
  layers: [
    { weights: [[1, -2, 3], [-4, 5, 6]], biases: [0, 0], activation: "tanh" },
    { weights: [[10, -20]], biases: [0], activation: "linear" },
  ],
};
const small: ModelLayer[] = [
  { name: "Input words", size: 3 },
  { name: "Encoder", size: 2, activation_offset: 0 },
  { name: "Output", size: 1 },
];

describe("NetworkView", () => {
  it("says so when the dataset doesn't describe its network", () => {
    render(<NetworkView />);
    expect(screen.getByText(EMPTY)).toBeInTheDocument();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("treats an empty description as none", () => {
    render(<NetworkView layers={[]} />);
    expect(screen.getByText(EMPTY)).toBeInTheDocument();
  });

  it("labels each layer with its name, size and recorded range, and each group", () => {
    render(<NetworkView layers={yelp} />);
    expect(screen.getByText("CLS embedding")).toBeInTheDocument();
    expect(screen.getByText("768 neurons")).toBeInTheDocument();
    expect(screen.getByText("activations 768–773")).toBeInTheDocument();
    expect(screen.getByText("DistilBERT")).toBeInTheDocument();
    expect(screen.getByText("Classifier")).toBeInTheDocument();
  });

  it("draws every neuron, and marks which layers are recorded", () => {
    render(<NetworkView layers={yelp} />);
    expect(screen.getAllByTestId("network-neuron")).toHaveLength(782);
    expect(screen.getAllByTestId("network-column-recorded")).toHaveLength(3);
    expect(screen.getAllByTestId("network-column-unrecorded")).toHaveLength(1);
    expect(screen.getAllByTestId("network-marker")).toHaveLength(3);
  });

  it("draws each weight, colored by sign and banded within its gap", () => {
    render(<NetworkView layers={small} network={net} />);
    const edges = screen.getAllByTestId("network-edge");
    expect(edges).toHaveLength(8);
    const thresholds = weightThresholds(net);
    const widths = [1, 2, 3];
    // The first edge is the first weight: input 0 into encoder unit 0.
    expect(edges[0]).toHaveAttribute("stroke", signColor(1));
    expect(edges[0]).toHaveAttribute("stroke-width", String(widths[magnitudeBand(1, thresholds[0])]));
    // The second gap's first weight, 10, is mid against its own gap's weights (10, 20), though thick
    // against the first gap's.
    expect(edges[6]).toHaveAttribute("stroke-width", "2");
    // The last is the second output weight, negative and the gap's largest.
    expect(edges[7]).toHaveAttribute("stroke", signColor(-20));
    expect(edges[7]).toHaveAttribute("stroke-width", "3");
    expect(screen.queryAllByTestId("network-connection-block")).toHaveLength(0);
  });

  it("runs each edge from its input neuron to its output neuron", () => {
    render(<NetworkView layers={small} network={net} />);
    const { columns } = layoutNetwork(small);
    // The sixth edge is weight [1][2]: input 2 into encoder unit 1.
    const edge = screen.getAllByTestId("network-edge")[5];
    expect(edge).toHaveAttribute("x1", String(columns[0].neurons[2].x));
    expect(edge).toHaveAttribute("y1", String(columns[0].neurons[2].y));
    expect(edge).toHaveAttribute("x2", String(columns[1].neurons[1].x));
    expect(edge).toHaveAttribute("y2", String(columns[1].neurons[1].y));
  });

  it("draws each group's outline over the connection blocks, so a block doesn't hide a box's edge", () => {
    render(<NetworkView layers={yelp} />);
    const [lastBlock] = screen.getAllByTestId("network-connection-block").slice(-1);
    for (const outline of screen.getAllByTestId("network-group-outline")) {
      expect(lastBlock.compareDocumentPosition(outline)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
    expect(screen.getAllByTestId("network-group-outline")).toHaveLength(2);
  });

  it("joins columns with plain connection blocks when there are no weights", () => {
    render(<NetworkView layers={small} />);
    expect(screen.getAllByTestId("network-connection-block")).toHaveLength(2);
    expect(screen.queryAllByTestId("network-edge")).toHaveLength(0);
  });

  it("joins columns with plain connection blocks when the weights don't fit the description", () => {
    const misfit = [small[0], { ...small[1], size: 5 }, small[2]];
    render(<NetworkView layers={misfit} network={net} />);
    expect(screen.queryAllByTestId("network-edge")).toHaveLength(0);
    expect(screen.getAllByTestId("network-connection-block")).toHaveLength(2);
  });

  it("draws connection blocks, not a crash, when the weight rows don't match the layer before", () => {
    const trimmed = { ...net, vocabulary: ["a", "b"] };
    const layers = [{ ...small[0], size: 2 }, small[1], small[2]];
    render(<NetworkView layers={layers} network={trimmed} />);
    expect(screen.queryAllByTestId("network-edge")).toHaveLength(0);
    expect(screen.getAllByTestId("network-connection-block")).toHaveLength(2);
  });

  it("joins a gridded layer with a connection block even when there are weights", () => {
    const wide: Network = {
      vocabulary: Array.from({ length: 40 }, (_, i) => `w${i}`),
      layers: [{
        weights: [new Array<number>(40).fill(1), new Array<number>(40).fill(-1)], biases: [0, 0], activation: "linear",
      }],
    };
    const layers: ModelLayer[] = [{ name: "Input words", size: 40 }, { name: "Output", size: 2 }];
    render(<NetworkView layers={layers} network={wide} />);
    expect(screen.getAllByTestId("network-connection-block")).toHaveLength(1);
    expect(screen.queryAllByTestId("network-edge")).toHaveLength(0);
  });

  it("joins a layer to a gridded one with a connection block even when there are weights", () => {
    const wide: Network = {
      vocabulary: ["a", "b"],
      layers: [{
        weights: Array.from({ length: 40 }, () => [1, -1]), biases: new Array<number>(40).fill(0), activation: "linear",
      }],
    };
    const layers: ModelLayer[] = [{ name: "Input words", size: 2 }, { name: "Hidden", size: 40 }];
    render(<NetworkView layers={layers} network={wide} />);
    expect(screen.getAllByTestId("network-connection-block")).toHaveLength(1);
    expect(screen.queryAllByTestId("network-edge")).toHaveLength(0);
  });

  it("draws at full size, so zoom enlarges the labels", () => {
    render(<NetworkView layers={yelp} />);
    const svg = screen.getByRole("img");
    const [, , w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    expect(svg).toHaveAttribute("width", String(w));
    expect(svg).toHaveAttribute("height", String(h));
    expect(screen.getByRole("region", { name: "Network diagram" })).toBeInTheDocument();
  });

  it("describes the layers to assistive technology", () => {
    render(<NetworkView layers={yelp} />);
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
      "CLS embedding, 768 neurons, activations 0–767; Hidden 1, 6 neurons, activations 768–773; "
      + "Hidden 2, 6 neurons, activations 774–779; Output, 2 neurons",
    );
  });
});
