import { trainedConfig } from "./config";
import { TrainedAlienConfig } from "./config-types";

/** A small, fast config the tests share. */
export const tiny: TrainedAlienConfig = {
  ...trainedConfig,
  conversationCount: 60,
  encoder: { ...trainedConfig.encoder, epochs: 40 },
  wordContributions: { seed: 1, orderings: 2 },
};
