/* eslint-disable no-bitwise -- the string hash and seed mixing are defined in 32-bit integer arithmetic */
import { createRng } from "../alien/rng";
import { S3ShapItem } from "../../src/core/types/s3-data";
import { WordContributionConfig } from "./config-types";
import { pathwayScoresFor, TrainedModel } from "./model";

const CLS = "[CLS]";
const SEP = "[SEP]";

/** FNV-1a over the string's UTF-16 code units, as an unsigned 32-bit integer. */
function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Each word token's mean marginal contribution to every trained pathway score, by permutation SHAP.
 * The value of a set of tokens is the pathway scores of the word shares of just those tokens. In each
 * random ordering the tokens are added one at a time and each is credited with the change in value.
 * The orderings come from the config seed mixed with the id's hash, so one conversation's result
 * doesn't depend on any other. Two copies of a word are separate tokens while sampling. The value of a
 * set of tokens depends only on its word counts, so exact Shapley values give every copy of a word the
 * same score; the sampled estimates differ, so each copy is then given the mean of its word's copies,
 * which leaves the total unchanged. A token outside the model's vocabulary is listed but never counted,
 * so it scores zero.
 */
export function wordContributions(
  id: string, turns: string[][], model: TrainedModel, config: WordContributionConfig,
): S3ShapItem {
  const { vocabulary } = model;
  const indexOf = new Map(vocabulary.map((word, i) => [word, i]));
  const pathwayCount = model.pathwayFit.loadings.length;

  // The vocabulary index of every token, or -1 outside the vocabulary, in layout order.
  const tokenIndexes = turns.flat().map(word => indexOf.get(word) ?? -1);
  const members: number[] = [];
  tokenIndexes.forEach((index, token) => { if (index !== -1) members.push(token); });

  const counts = new Array<number>(vocabulary.length).fill(0);
  const shares = new Array<number>(vocabulary.length).fill(0);
  const valueOfCounts = (total: number): number[] => {
    for (let i = 0; i < counts.length; i++) shares[i] = total === 0 ? 0 : counts[i] / total;
    return pathwayScoresFor(model, shares);
  };

  const base = valueOfCounts(0);
  const sums = tokenIndexes.map(() => new Array<number>(pathwayCount).fill(0));
  const rng = createRng((config.seed ^ hashString(id)) >>> 0);
  const order = [...members];

  for (let round = 0; round < config.orderings; round++) {
    // Fisher-Yates shuffle.
    for (let i = order.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      [order[i], order[j]] = [order[j], order[i]];
    }
    counts.fill(0);
    let previous = base;
    order.forEach((token, added) => {
      counts[tokenIndexes[token]]++;
      const value = valueOfCounts(added + 1);
      for (let p = 0; p < pathwayCount; p++) sums[token][p] += value[p] - previous[p];
      previous = value;
    });
  }

  counts.fill(0);
  for (const token of members) counts[tokenIndexes[token]]++;
  const unmasked = valueOfCounts(members.length);

  const zero = () => new Array<number>(pathwayCount).fill(0);

  // Copies of one word share the mean of their sampled scores, as exact Shapley values would.
  const scores = sums.map(sum => sum.map(total => total / config.orderings));
  const copies = new Map<number, number[]>();
  for (const token of members) {
    copies.set(tokenIndexes[token], [...(copies.get(tokenIndexes[token]) ?? []), token]);
  }
  for (const tokens of copies.values()) {
    const mean = zero().map((_, p) => tokens.reduce((total, token) => total + scores[token][p], 0) / tokens.length);
    for (const token of tokens) scores[token] = [...mean];
  }

  const words: S3ShapItem["words"] = [{ word: CLS, scores: zero() }];
  let next = 0;
  for (const turn of turns) {
    for (const word of turn) {
      words.push({ word, scores: scores[next] });
      next++;
    }
    words.push({ word: SEP, scores: zero() });
  }
  return { id, base_values: base, unmasked_values: unmasked, words };
}
/* eslint-enable no-bitwise */
