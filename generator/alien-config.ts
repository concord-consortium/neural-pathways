import { AlienConfig } from "./alien/config-types";
import {
  ACTIVATIONS, BASE_ATTRIBUTES, FILLER_FRAGMENTS, THRESHOLDS, WORD_GROUPS, groupBuilder,
  withPathwayAssignments,
} from "./alien/config-common";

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
  hiddenFactor: { key: "hungry", seed: 1, rateWhenBiasOn: 0.75, rateWhenBiasOff: 0.02, effect: 1.5 },
  targetOffset: 0.45,
  targetNoiseSd: 0.1,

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
  hiddenFactor: { key: "hungry", seed: 1, rateWhenBiasOn: 0.75, rateWhenBiasOff: 0.02, effect: 1.5 },
  targetOffset: 0.45,
  targetNoiseSd: 0.1,
  // Looking Inside a Neural Network and Extract the Neural Pathways draw this network, so its shape
  // is theirs: an embedding of 10, then 8 and 6 units tracking the 14 neurons in order. A target
  // scale of 0.75 fills the hidden layers' gauges about halfway on a typical conversation; smaller
  // scales leave them mostly empty. The fitting settings and the seed reach every classification by
  // the margin in about 1,500 epochs.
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
