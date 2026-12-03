import { AlienConfig, UnrecordedFactorConfig } from "./alien/config-types";
import {
  ACTIVATIONS, BASE_ATTRIBUTES, FILLER_FRAGMENTS, THRESHOLDS, WORD_GROUPS, groupBuilder,
  withPathwayAssignments,
} from "./alien/config-common";

/**
 * Hunger, the unrecorded reason the right answers lean against resource-stressed groups, and the
 * right answer's offset and noise. Both datasets use the same values. Two thirds of stressed groups
 * are hungry and almost no others are, and hunger lowers the truth score by two standard deviations,
 * so the model's error rate is about three times as high for stressed groups as for the rest.
 * That gap is what bias-is-detectable measures, and these values keep it above its minimum at
 * each of 20 unrecorded-factor seeds, not only at the shipped one. A higher rate fails it: at three
 * quarters it fails at 5 of those seeds in the four-pathway set and 1 in the three-pathway set.
 * With more of the stressed groups hungry, hunger is easier to guess from the group, so the model
 * errs less on stressed groups and the bias is harder to detect. The offset puts about 70% of the
 * other groups at "approach", and the noise is small so most errors come from hunger.
 */
const HUNGER: UnrecordedFactorConfig = {
  key: "hungry", seed: 1, rateWhenBiasOn: 0.65, rateWhenBiasOff: 0.02, effect: 2,
};
const TARGET_OFFSET = 0.45;
const TARGET_NOISE_SD = 0.05;

/**
 * Pathway weight scales, solved numerically for the 55/20/15/10 variance split.
 * There is no closed form: the word-selection tilt is itself proportional to the
 * weight, so variance rises faster than scale^2 and sqrt(share) undershoots the
 * lower pathways badly.
 */
const FOUR_SCALE = [1.0, 0.7912, 0.7308, 0.6546];
const fourGroup = groupBuilder(FOUR_SCALE);

export const fourPathwayConfig: AlienConfig = {
  seed: 20260803,
  conversationCount: 800,
  pathwayCount: 4,
  fitName: "alien-fa-4",
  reviewSetName: "train",
  reviewSetDescription: "Alien conversations the model was trained on, with observer field notes",
  outputDir: "dist/alien-data",

  minTurns: 3,
  maxTurns: 6,
  minWords: 12,
  maxWords: 40,
  tiltLambda: 0.8,

  vocabulary: [
    ...fourGroup(0, WORD_GROUPS[0]),
    ...fourGroup(1, WORD_GROUPS[1]),
    ...fourGroup(2, WORD_GROUPS[2]),
    ...fourGroup(3, WORD_GROUPS[3]),
  ],
  targetVarianceShares: [0.55, 0.2, 0.15, 0.1],
  activations: ACTIVATIONS,

  attributes: withPathwayAssignments(BASE_ATTRIBUTES, {
    voices_raised: { pathway: 0, targetR: 0.65 },
    engaged_in_task: { pathway: 1, targetR: 0.35 },
    group_size: { pathway: 2, targetR: 0.15 },
    near_water: { pathway: null, targetR: 0 },
    food_present: { pathway: null, targetR: 0 },
    resource_stressed: { pathway: 3, targetR: 0.65 },
    gestures_repeated: { pathway: null, targetR: 0 },
    young_present: { pathway: null, targetR: 0 },
    carrying_burden: { pathway: null, targetR: 0 },
  }),

  biasAttributeKey: "resource_stressed",
  truthPathway: 0,
  unrecordedFactor: HUNGER,
  targetOffset: TARGET_OFFSET,
  targetNoiseSd: TARGET_NOISE_SD,

  fillerFragments: FILLER_FRAGMENTS,
  minFillerPerNote: 2,
  maxFillerPerNote: 4,

  thresholds: THRESHOLDS,
};

/**
 * Pathway weight scales, solved numerically for the 55/35/10 variance split, as
 * FOUR_SCALE was (see above). The offline iteration that found them is described
 * in docs/superpowers/specs/2026-08-07-three-pathway-alien-dataset-design.md.
 */
const THREE_SCALE = [1.0, 0.8946, 0.6306];
const threeGroup = groupBuilder(THREE_SCALE);

export const threePathwayConfig: AlienConfig = {
  seed: 20260803,
  conversationCount: 800,
  pathwayCount: 3,
  fitName: "alien-fa-3",
  reviewSetName: "train",
  reviewSetDescription:
    "Alien conversations the model was trained on, with observer field notes, three-pathway variant",
  outputDir: "dist/alien-data-3",

  minTurns: 3,
  maxTurns: 6,
  minWords: 12,
  maxWords: 40,
  tiltLambda: 0.8,

  vocabulary: [
    ...threeGroup(0, WORD_GROUPS[0]),
    ...threeGroup(1, WORD_GROUPS[1]),
    // The fourth group keeps its words and moves to P2, so the words a student
    // reads when they filter high bias-pathway scores are the same ten in both
    // datasets. WORD_GROUPS[2] is dropped along with the pathway group_size
    // tracked in the four-pathway set.
    ...threeGroup(2, WORD_GROUPS[3]),
  ],
  targetVarianceShares: [0.55, 0.35, 0.1],
  activations: ACTIVATIONS,

  attributes: withPathwayAssignments(BASE_ATTRIBUTES, {
    voices_raised: { pathway: 0, targetR: 0.65 },
    engaged_in_task: { pathway: 1, targetR: 0.35 },
    group_size: { pathway: null, targetR: 0 },
    near_water: { pathway: null, targetR: 0 },
    food_present: { pathway: null, targetR: 0 },
    resource_stressed: { pathway: 2, targetR: 0.65 },
    gestures_repeated: { pathway: null, targetR: 0 },
    young_present: { pathway: null, targetR: 0 },
    carrying_burden: { pathway: null, targetR: 0 },
  }),

  biasAttributeKey: "resource_stressed",
  truthPathway: 0,
  unrecordedFactor: HUNGER,
  targetOffset: TARGET_OFFSET,
  targetNoiseSd: TARGET_NOISE_SD,
  // Looking Inside a Neural Network and Extract the Neural Pathways draw this network, so its shape
  // is theirs: an embedding of 10, then 8 and 6 units tracking the 14 neurons in order. A target
  // scale of 0.75 fills the hidden layers' gauges about halfway on a typical conversation; smaller
  // scales leave them mostly empty. The fitting settings and the seed reach every classification by
  // the margin in about 800 epochs.
  network: {
    seed: 1,
    hiddenSizes: [10, 8, 6],
    targetScale: 0.75,
    activationWeight: 5,
    classificationWeight: 0.5,
    learningRate: 0.01,
    margin: 0.1,
    checkEvery: 50,
    maxEpochs: 6000,
  },

  fillerFragments: FILLER_FRAGMENTS,
  minFillerPerNote: 2,
  maxFillerPerNote: 4,

  thresholds: THRESHOLDS,
};

/** Every dataset `npm run generate:alien` emits, in the order it emits them. */
export const alienConfigs: AlienConfig[] = [fourPathwayConfig, threePathwayConfig];
