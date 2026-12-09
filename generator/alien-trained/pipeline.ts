import { STANDARD_L2_C, logisticRegression } from "../../src/core/math/regression";
import { wordShares } from "../../src/core/network/forward";
import { Activations, reconstructionR2 } from "../alien/activations";
import { solveAttributes } from "../alien/attributes";
import { buildCorpus } from "../alien/conversations";
import { buildDataset, conversationId, conversationText } from "../alien/emit";
import { fitFactorAnalysis } from "../alien/factor-analysis";
import { TemplateNoteRenderer, renderNotes } from "../alien/notes";
import { Outcomes, outcomesFromModel, solveOutcomes } from "../alien/outcomes";
import { createRng } from "../alien/rng";
import { GeneratorRun } from "../alien/pipeline";
import { TrainedAlienConfig } from "./config-types";
import { validateTrainedConfig } from "./config-validation";
import { encode, trainEncoder } from "./encoder";
import {
  AlignedPathways, TrainedModel, alignFactors, factorScoresFor, pathwayScoresFor, standardizeInput, toNetwork,
  trainedLayers,
} from "./model";
import { wordContributions } from "./word-contributions";

export interface TrainedRun extends GeneratorRun {
  config: TrainedAlienConfig;
  /** The emitted, trained pathway scores; corpus.scores stays the authored averaged scores. */
  pathwayScores: number[][];
  model: TrainedModel;
  /** solveOutcomes's fit on the authored scores, for the summary's comparison. */
  worldOutcomes: Outcomes;
  aligned: AlignedPathways;
}

function column(rows: number[][], j: number): number[] {
  return rows.map(row => row[j]);
}

/**
 * Per-column mean and sd: the population sd, or the sample sd when `sample` is set. Throws naming the
 * column when one is constant.
 */
function columnStats(rows: number[][], what: string, sample = false): { mean: number[]; sd: number[] } {
  const mean: number[] = [];
  const sd: number[] = [];
  for (let j = 0; j < rows[0].length; j++) {
    const values = column(rows, j);
    const m = values.reduce((sum, value) => sum + value, 0) / values.length;
    const divisor = sample ? values.length - 1 : values.length;
    const s = Math.sqrt(values.reduce((sum, value) => sum + (value - m) ** 2, 0) / divisor);
    if (!(s > 0)) throw new Error(`The ${what} column ${j} has zero standard deviation, so it can't be standardized`);
    mean.push(m);
    sd.push(s);
  }
  return { mean, sd };
}

/**
 * The stage order for the trained generator. The one PRNG feeds the same draws, in the same order, as the
 * constructed pipeline up to the notes, so the conversations are the same for a given seed. The model reads
 * only word shares (the encoder) and the neurons (the classifier); pathway scores build the world and
 * check the result.
 */
export function generateTrained(config: TrainedAlienConfig): TrainedRun {
  validateTrainedConfig(config);
  const rng = createRng(config.seed);

  const corpus = buildCorpus(config, rng);
  const solvedAttributes = solveAttributes(corpus.scores, config, rng);
  const worldOutcomes = solveOutcomes(corpus.scores, solvedAttributes, config, rng);
  const notes = renderNotes(solvedAttributes, config, new TemplateNoteRenderer(config), rng);

  const vocabulary = config.vocabulary.map(entry => entry.word).sort();
  const texts = corpus.conversations.map(conversation => conversationText(conversation.turns));
  const shares = texts.map(text => wordShares(vocabulary, text));
  const input = columnStats(shares, "word share");
  const inputs = shares.map(row => standardizeInput({ inputMean: input.mean, inputSd: input.sd }, row));

  const encoder = trainEncoder(inputs, config.encoder);
  const rawNeurons = inputs.map(row => encode(encoder, row));
  const neuron = columnStats(rawNeurons, "neuron");
  const standardized = rawNeurons.map(row => row.map((v, j) => (v - neuron.mean[j]) / neuron.sd[j]));

  const fit = fitFactorAnalysis(standardized, config.pathwayCount);
  if (!fit.converged) {
    throw new Error(`Factor analysis of the neurons did not converge within ${fit.iterations} iterations`);
  }
  const aligned = alignFactors(fit, standardized, corpus.scores);

  // logisticRegression reports its terms per standard deviation of each neuron, so put them back on the
  // raw neurons. Its sd is the sample sd.
  const classifierFit = logisticRegression(rawNeurons, worldOutcomes.target, { l2C: STANDARD_L2_C });
  if (!classifierFit) {
    throw new Error(
      "The logistic fit of the target on the neurons failed: the target is all one class, or a neuron is constant",
    );
  }
  if (!classifierFit.converged) throw new Error("The logistic fit of the target on the neurons did not converge");
  const n = rawNeurons.length;
  const sampleSd = neuron.sd.map(sd => sd * Math.sqrt(n / (n - 1)));
  const coefficients = classifierFit.terms.map((term, j) => term.coefficient / sampleSd[j]);
  const intercept = coefficients.reduce((sum, c, j) => sum - c * neuron.mean[j], classifierFit.intercept);

  const scoring = {
    inputMean: input.mean, inputSd: input.sd, encoder, neuronMean: neuron.mean, neuronSd: neuron.sd,
    pathwayFit: aligned.fit,
  };
  const factorScores = shares.map(row => factorScoresFor(scoring, row));
  const factorScoreStats = columnStats(factorScores, "pathway factor score", true);
  const model: TrainedModel = {
    ...scoring,
    vocabulary,
    pathwayScoreMean: factorScoreStats.mean,
    pathwayScoreSd: factorScoreStats.sd,
    classifier: { coefficients, intercept },
  };

  const biasValues = solvedAttributes.find(attribute => attribute.key === config.biasAttributeKey)?.values;
  if (!biasValues) throw new Error(`Bias attribute "${config.biasAttributeKey}" was not solved`);
  const outcomes = outcomesFromModel(worldOutcomes, classifierFit.linearPredictor, model.classifier, biasValues);

  const pathwayScores = shares.map(row => pathwayScoresFor(model, row));

  // The heatmap rebuilds a conversation's neurons as Σ pathway score × loading. Factor analysis's loadings
  // go with its factor scores, so each pathway's loadings are scaled by the sd its scores were divided by;
  // the product, and so the rebuilt neurons and reconstruction_r2, are the factor analysis's own. The
  // explained variance is the factor analysis's too, which the scaled loadings' summed squares don't give.
  const loadings = aligned.fit.loadings.map((row, p) => row.map(value => value * model.pathwayScoreSd[p]));
  const reconstructed = pathwayScores.map(scores => loadings[0].map((_, j) =>
    scores.reduce((sum, score, p) => sum + score * loadings[p][j], 0)));
  const activations: Activations = {
    loadings,
    explainedVariancePerPathway: aligned.fit.explainedVariancePerFactor.slice(0, config.pathwayCount),
    noiseVariance: aligned.fit.noiseVariance,
    scalerMean: neuron.mean,
    scalerScale: neuron.sd,
    standardized,
    raw: rawNeurons,
    reconstructionR2: standardized.map((row, i) => reconstructionR2(row, reconstructed[i])),
  };

  const shapItems = corpus.conversations.map((conversation, i) =>
    wordContributions(conversationId(texts[i]), conversation.turns, model, config.wordContributions));

  const dataset = buildDataset({
    corpus, solvedAttributes, outcomes, notes, activations, config, pathwayScores, shapItems,
  });
  dataset.index.metadata.network = toNetwork(model);
  dataset.index.metadata.layers = trainedLayers(dataset.index.metadata.network);

  return {
    config, corpus, solvedAttributes, outcomes, notes, activations, dataset,
    pathwayScores, model, worldOutcomes, aligned,
  };
}
