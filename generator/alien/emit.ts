import { createHash } from "crypto";
import * as fs from "fs";
import * as path from "path";
import { logisticRegression, STANDARD_L2_C } from "../../src/core/math/regression";
import { AttributeDefinition } from "../../src/core/types/attributes";
import { S3Index, S3Item, S3ShapItem } from "../../src/core/types/s3-data";
import { Activations } from "./activations";
import { SolvedAttribute } from "./attributes";
import { AlienConfig } from "./config-types";
import { Corpus } from "./conversations";
import { Outcomes } from "./outcomes";

const CLS = "[CLS]";
const SEP = "[SEP]";
const ID_LENGTH = 12;

// The on-disk shapes, which keep the wire's `reviews` key (see S3Index in
// src/core/types/s3-data.ts).

export interface IndexWire {
  metadata: S3Index["metadata"];
  reviews: S3Item[];
}

export interface ShapBucketWire {
  reviews: S3ShapItem[];
}

/** The largest |score| of any word in the buckets, for the scale's ends. */
export function wordScoreMax(shapBuckets: Iterable<ShapBucketWire>): number {
  // Loops, not Math.max(...scores): the spread of every word score could overflow the stack.
  let max = 0;
  for (const bucket of shapBuckets) {
    for (const review of bucket.reviews) {
      for (const { scores } of review.words) {
        for (const score of scores) max = Math.max(max, Math.abs(score));
      }
    }
  }
  return max;
}

export interface ActivationBucketWire {
  reviews: { id: string; activations: number[] }[];
}

export interface Dataset {
  index: IndexWire;
  /** Keyed by the two-hex bucket, matching id.slice(0, 2). */
  shapBuckets: Map<string, ShapBucketWire>;
  /** Same bucketing, raw activations per conversation. */
  activationBuckets: Map<string, ActivationBucketWire>;
  texts: string[];
  ids: string[];
}

export interface BuildDatasetInput {
  corpus: Corpus;
  solvedAttributes: SolvedAttribute[];
  outcomes: Outcomes;
  notes: string[];
  activations: Activations;
  config: AlienConfig;
  /**
   * [conversation][pathway]; used in place of corpus.scores when another model supplies the scores. Each
   * pathway's scores must have mean 0 and sample sd 1, as corpus.scores do.
   */
  pathwayScores?: number[][];
  /** One SHAP item per conversation in corpus order; used in place of the word-weight items. */
  shapItems?: S3ShapItem[];
}

export function conversationText(turns: string[][]): string {
  return turns.map(turn => turn.join(" ")).join("\n");
}

export function conversationId(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex").slice(0, ID_LENGTH);
}

function attributeDefinitions(config: AlienConfig): AttributeDefinition[] {
  return config.attributes.map(attribute => {
    const definition: AttributeDefinition = {
      key: attribute.key,
      label: attribute.label,
      description: attribute.description,
      type: attribute.type,
      hidden: attribute.hidden,
    };
    if (attribute.type !== "binary") {
      definition.min = attribute.minValue;
      definition.max = attribute.minValue + attribute.valueShares.length - 1;
    }
    if (attribute.valueLabels) definition.valueLabels = attribute.valueLabels;
    return definition;
  });
}

/**
 * Each pathway's summed squared loadings over the neuron count, the definition
 * the yelp fits use. By construction this equals targetVarianceShares times
 * explainedVarianceTotal. The summary also prints the word-sum split the SCALE
 * constants were tuned for; the app reports this loading-based split.
 */
function explainedVariancePerPathway(loadings: number[][], neuronCount: number): number[] {
  return loadings.map(row => row.reduce((sum, value) => sum + value * value, 0) / neuronCount);
}

function shapForConversation(
  id: string,
  turns: string[][],
  scores: number[],
  corpus: Corpus,
  config: AlienConfig,
  weightOf: Map<string, number[]>,
): S3ShapItem {
  const zero = new Array<number>(config.pathwayCount).fill(0);

  const words: { word: string; scores: number[] }[] = [{ word: CLS, scores: [...zero] }];
  for (const turn of turns) {
    for (const word of turn) {
      const weights = weightOf.get(word);
      if (!weights) throw new Error(`Word "${word}" is not in the vocabulary`);
      words.push({ word, scores: weights.map((weight, p) => weight / corpus.scoreSd[p]) });
    }
    words.push({ word: SEP, scores: [...zero] });
  }

  return {
    id,
    base_values: corpus.scoreMean.map((mean, p) => -mean / corpus.scoreSd[p]),
    unmasked_values: [...scores],
    words,
  };
}

/** How far a pathway's score mean may be from 0, and its sample sd from 1, for it to count as standardized. */
const STANDARDIZED_TOLERANCE = 1e-9;

/**
 * Throws unless each pathway's scores have mean 0 and sample sd 1. pathway_importance is fit per sample
 * sd, with the intercept for centered scores, and the app predicts a conversation's class from intercept
 * + Σ score × importance with no scaling, so that sum is the fit's prediction only on standardized scores.
 */
export function checkStandardized(pathwayScores: number[][]): void {
  const n = pathwayScores.length;
  pathwayScores[0].forEach((_, p) => {
    const mean = pathwayScores.reduce((sum, row) => sum + row[p], 0) / n;
    const sd = Math.sqrt(pathwayScores.reduce((sum, row) => sum + (row[p] - mean) ** 2, 0) / (n - 1));
    if (Math.abs(mean) > STANDARDIZED_TOLERANCE || Math.abs(sd - 1) > STANDARDIZED_TOLERANCE) {
      throw new Error(
        `Pathway ${p}'s scores have mean ${mean.toPrecision(4)} and sample sd ${sd.toPrecision(4)}; `
        + "the app sums score × importance unscaled, so the scores must have mean 0 and sample sd 1",
      );
    }
  });
}

export function buildDataset(input: BuildDatasetInput): Dataset {
  const { corpus, solvedAttributes, outcomes, notes, activations, config } = input;
  const { fitName, reviewSetName } = config;
  const pathwayScores = input.pathwayScores ?? corpus.scores;
  checkStandardized(pathwayScores);

  const texts = corpus.conversations.map(conversation => conversationText(conversation.turns));
  const ids = texts.map(conversationId);
  const unique = new Set(ids);
  if (unique.size !== ids.length) {
    throw new Error(
      `${ids.length - unique.size} conversations share an id. Two conversations drew identical `
      + `text; widen the word or turn range, or raise the vocabulary size.`,
    );
  }

  const reviews: S3Item[] = texts.map((text, i) => {
    const scores = pathwayScores[i];
    const sumOfSquares = scores.reduce((sum, value) => sum + value * value, 0);
    const attributes: Record<string, number> = {};
    for (const solved of solvedAttributes) attributes[solved.key] = solved.values[i];

    return {
      id: ids[i],
      sources: { [reviewSetName]: [i] },
      text,
      target: outcomes.target[i],
      target_label: outcomes.targetLabel[i],
      observation: notes[i],
      attributes,
      pathway_scores: { [fitName]: [...scores] },
      reconstruction_r2: { [fitName]: activations.reconstructionR2[i] },
      pathway_variance_fractions: {
        [fitName]: scores.map(value => (sumOfSquares === 0 ? 0 : (value * value) / sumOfSquares)),
      },
      has_shap: [fitName],
      classification: outcomes.classification[i],
      classification_probability: outcomes.classificationProbability[i],
    };
  });

  // Signed log-odds per standard deviation of each pathway, as the real fits
  // report it, fit to the model's own probabilities with the standard penalty.
  // In the constructed datasets the classification is an exact rule on the
  // scores, so a fit to it would be separable: the penalty alone would set the
  // weights' size, and they would come out about 2.5 times the model's. Fitting
  // the probabilities avoids that, and works the same when another model
  // supplies the scores.
  const importance = logisticRegression(
    pathwayScores, outcomes.classificationProbability, { probabilityTarget: true, l2C: STANDARD_L2_C },
  );
  if (!importance) {
    throw new Error("pathway_importance: the logistic fit failed; check the classification probabilities");
  }
  if (!importance.converged) {
    throw new Error(
      "pathway_importance: the logistic fit did not converge within its iteration cap; check "
      + "the classification probabilities and the penalty",
    );
  }

  if (input.shapItems) {
    if (input.shapItems.length !== ids.length) {
      throw new Error(`${input.shapItems.length} SHAP items for ${ids.length} conversations`);
    }
    input.shapItems.forEach((item, i) => {
      if (item.id !== ids[i]) {
        throw new Error(`SHAP item ${i} has id ${item.id}, but the conversation's id is ${ids[i]}`);
      }
    });
  }
  const weightOf = new Map(config.vocabulary.map(entry => [entry.word, entry.weights]));
  const shapBuckets = new Map<string, ShapBucketWire>();
  ids.forEach((id, i) => {
    const bucket = id.slice(0, 2);
    if (!shapBuckets.has(bucket)) shapBuckets.set(bucket, { reviews: [] });
    (shapBuckets.get(bucket) as ShapBucketWire).reviews.push(input.shapItems
      ? input.shapItems[i]
      : shapForConversation(id, corpus.conversations[i].turns, corpus.scores[i], corpus, config, weightOf));
  });

  const activationBuckets = new Map<string, ActivationBucketWire>();
  ids.forEach((id, i) => {
    const bucket = id.slice(0, 2);
    if (!activationBuckets.has(bucket)) activationBuckets.set(bucket, { reviews: [] });
    (activationBuckets.get(bucket) as ActivationBucketWire).reviews.push({ id, activations: activations.raw[i] });
  });

  const index: IndexWire = {
    metadata: {
      fa_fits: {
        [fitName]: {
          source_split: reviewSetName,
          n_pathways: config.pathwayCount,
          explained_variance_per_pathway: explainedVariancePerPathway(
            activations.loadings, config.activations.neuronCount,
          ),
          explained_variance_total: explainedVariancePerPathway(
            activations.loadings, config.activations.neuronCount,
          ).reduce((sum, value) => sum + value, 0),
          loadings: activations.loadings,
          noise_variance: activations.noiseVariance,
          scaler_mean: activations.scalerMean,
          scaler_scale: activations.scalerScale,
          pathway_importance: importance.terms.map(term => term.coefficient),
          pathway_importance_intercept: importance.intercept,
          pathway_score_min: pathwayScores[0].map((_, p) =>
            pathwayScores.reduce((min, row) => Math.min(min, row[p]), Infinity)),
          pathway_score_max: pathwayScores[0].map((_, p) =>
            pathwayScores.reduce((max, row) => Math.max(max, row[p]), -Infinity)),
          word_score_max: wordScoreMax(shapBuckets.values()),
        },
      },
      review_sets: {
        [reviewSetName]: {
          count: reviews.length,
          description: config.reviewSetDescription,
        },
      },
      attributes: attributeDefinitions(config),
    },
    reviews,
  };

  return { index, shapBuckets, activationBuckets, texts, ids };
}

export function writeDataset(outputDir: string, dataset: Dataset): void {
  // Replace rather than merge: a retune changes ids, and leftovers from the
  // previous run would sit in the buckets as conversations the index never
  // mentions.
  fs.rmSync(outputDir, { recursive: true, force: true });
  const fitName = Object.keys(dataset.index.metadata.fa_fits)[0];
  const shapDir = path.join(outputDir, "shap", fitName);
  fs.mkdirSync(shapDir, { recursive: true });

  fs.writeFileSync(path.join(outputDir, "index.json"), JSON.stringify(dataset.index));
  for (const bucket of [...dataset.shapBuckets.keys()].sort()) {
    fs.writeFileSync(
      path.join(shapDir, `${bucket}.json`),
      JSON.stringify(dataset.shapBuckets.get(bucket)),
    );
  }

  const activationsDir = path.join(outputDir, "activations");
  fs.mkdirSync(activationsDir, { recursive: true });
  for (const bucket of [...dataset.activationBuckets.keys()].sort()) {
    fs.writeFileSync(
      path.join(activationsDir, `${bucket}.json`),
      JSON.stringify(dataset.activationBuckets.get(bucket)),
    );
  }
}
