import { DatasetDefinition } from "../../../core/datasets/dataset-definition";
import {
  alien3Dataset as alien3Definition, createAlienDataset,
} from "../../../core/datasets/alien3-dataset";
import { DatasetConfig } from "./dataset-config";

/**
 * Adds the explorer's search help to a core alien definition. Every other
 * field these datasets have beyond the shared ones is an attribute, and the help
 * dialog lists those separately. The alien datasets have neuron activations, so
 * R² is meaningful.
 */
function withAlienSearch(definition: DatasetDefinition): DatasetConfig {
  return {
    ...definition,
    searchPlaceholder: "voices_raised:1 AND pathway_0:>1",
    searchFields: [
      { name: "reconstruction_r2", description: "Reconstruction R²" },
    ],
  };
}

export const alienDataset = withAlienSearch(createAlienDataset({
  id: "alien",
  label: "Alien Conversations (4 pathways)",
  baseUrl: "alien-data/",
}));

export const alien3Dataset = withAlienSearch(alien3Definition);

/** The three-pathway alien conversations, with neurons, predictions and pathways from a model trained on them. */
export const alien3TrainedDataset = withAlienSearch(createAlienDataset({
  id: "alien3-trained",
  label: "Alien Conversations (trained model)",
  // Published by `npm run generate:alien-trained -- --upload vN`; see generator/alien-trained/upload.ts.
  baseUrl: "https://models-resources.s3.amazonaws.com/neural-pathways/data/alien-3-trained/v2/",
}));
