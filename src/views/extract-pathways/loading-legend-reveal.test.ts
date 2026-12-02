import { finishedPathways, restScene } from "./extract-scene";
import { loadingLegendReveal } from "./loading-legend-reveal";

const COLUMN_SIZES = [10, 8, 6, 2];
const LOADINGS = [[0.5, -0.5, 0.25]];

function sceneWithLines(lines: number, done = false) {
  const scene = restScene(COLUMN_SIZES, 1);
  scene.pathways = { ...finishedPathways(LOADINGS), lines, done };
  return scene;
}

describe("loadingLegendReveal", () => {
  it("is undefined while there are no pathways", () => {
    expect(loadingLegendReveal(restScene(COLUMN_SIZES, 1))).toBeUndefined();
  });

  it("is undefined until the lines start to draw", () => {
    expect(loadingLegendReveal(sceneWithLines(0))).toBeUndefined();
  });

  it("widens with the lines, still transparent until they are 0.35 drawn", () => {
    expect(loadingLegendReveal(sceneWithLines(0.2))).toEqual({ width: 0.2, opacity: 0 });
    expect(loadingLegendReveal(sceneWithLines(0.35))).toEqual({ width: 0.35, opacity: 0 });
  });

  it("fades in behind the lines once they pass 0.35", () => {
    const reveal = loadingLegendReveal(sceneWithLines(0.5));
    expect(reveal!.width).toBe(0.5);
    expect(reveal!.opacity).toBeCloseTo(0.2143, 4);
  });

  it("is at its full width but not quite opaque when the lines finish, before the pathways are done", () => {
    const reveal = loadingLegendReveal(sceneWithLines(1));
    expect(reveal!.width).toBe(1);
    expect(reveal!.opacity).toBeCloseTo(0.9286, 4);
  });

  it("is fully shown once the pathways are done", () => {
    expect(loadingLegendReveal(sceneWithLines(0.5, true))).toEqual({ width: 1, opacity: 1 });
  });
});
