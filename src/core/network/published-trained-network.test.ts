import fixture from "./__fixtures__/alien3-trained-v2.json";
import { forward, predictedClass } from "./forward";
import { Network } from "./network";

// The app reads the trained alien dataset from the published version its baseUrl names, and a published
// version that merged code reads is never replaced. These tests fail when a change to the forward pass,
// or to how a text becomes word shares, would make the app disagree with what that version recorded.
const network = fixture.network as Network;
const TOLERANCE = 1e-9;

describe(`the published trained alien network (${fixture.version})`, () => {
  it("takes word shares", () => {
    expect(network.input).toBe("shares");
  });

  it.each(fixture.conversations)("gives $id its published classification", ({ text, classification }) => {
    expect(predictedClass(forward(network, text))).toBe(classification);
  });

  it.each(fixture.conversations)("gives $id its published probability", ({ text, classification_probability }) => {
    const [wait, approach] = forward(network, text).layers[1];
    const logOdds = Math.log(classification_probability / (1 - classification_probability));
    expect(Math.abs(approach - wait - logOdds)).toBeLessThan(TOLERANCE);
  });

  it.each(fixture.conversations)("gives $id its published activations", ({ text, activations }) => {
    const first = forward(network, text).layers[0];
    expect(first).toHaveLength(activations.length);
    first.forEach((value, j) => expect(Math.abs(value - activations[j])).toBeLessThan(TOLERANCE));
  });
});
