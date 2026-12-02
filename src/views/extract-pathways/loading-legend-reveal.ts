import { clamp01 } from "../../core/network-diagram/easing";
import { ExtractScene } from "./extract-scene";

/**
 * How much of the loading legend in the panel's head shows. Until the pathways' lines start it is
 * undefined, and the legend takes no room in the head. As the lines draw it slides open with them,
 * `width` being a fraction of its natural width, and fades in a little behind them, from 0.35 of the
 * way through, reaching 0.93 as the lines end. Once the pathways are done it shows in full. It
 * follows the lines rather than a clock, so speed, Animate off and reduced motion apply to it as
 * they do to the lines, and coming back to the view shows it at once.
 */
export function loadingLegendReveal(scene: ExtractScene): { width: number; opacity: number } | undefined {
  const pathways = scene.pathways;
  if (!pathways || pathways.lines === 0) {
    return undefined;
  }
  if (pathways.done) {
    return { width: 1, opacity: 1 };
  }
  return { width: pathways.lines, opacity: clamp01((pathways.lines - 0.35) / 0.7) };
}
