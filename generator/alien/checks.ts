import { logisticRegression, STANDARD_L2_C } from "../../src/core/math/regression";
import { pearson } from "../../src/core/math/statistics";
import { forward } from "../../src/core/network/forward";
import { Network } from "../../src/core/network/network";
import { solvedFor } from "./attributes";
import { factorScores, fitFactorAnalysis } from "./factor-analysis";
import { layerProblems } from "./layers";
import { GeneratorRun } from "./pipeline";

export interface CheckResult {
  name: string;
  passed: boolean;
  /** The measured value beside the threshold it was judged against. */
  detail: string;
}

function worst(values: number[]): number {
  return values.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
}

export function shapAdditivity(run: GeneratorRun): CheckResult {
  const { config, dataset } = run;
  const scoreById = new Map(
    dataset.index.reviews.map(review => [review.id, review.pathway_scores[config.fitName]]),
  );
  let largest = 0;
  for (const bucket of dataset.shapBuckets.values()) {
    for (const entry of bucket.reviews) {
      const expected = scoreById.get(entry.id) as number[];
      for (let p = 0; p < config.pathwayCount; p++) {
        const total = entry.words.reduce((sum, word) => sum + word.scores[p], entry.base_values[p]);
        largest = Math.max(largest, Math.abs(total - expected[p]));
      }
    }
  }
  const limit = config.thresholds.shapTolerance;
  return {
    name: "shap-additivity",
    passed: largest <= limit,
    detail: `largest deviation ${largest.toExponential(2)} (limit ${limit.toExponential(2)})`,
  };
}

export function noteEvidence(run: GeneratorRun): CheckResult {
  const { config, solvedAttributes, notes } = run;
  const problems: string[] = [];
  notes.forEach((note, i) => {
    for (const attribute of config.attributes) {
      const value = solvedFor(solvedAttributes, attribute.key).values[i];
      const attesting = attribute.notes[value].filter(fragment => note.includes(fragment));
      if (attesting.length !== 1) {
        problems.push(`item ${i} ${attribute.key}=${value} attested ${attesting.length} times`);
      }
      for (const [other, fragments] of Object.entries(attribute.notes)) {
        if (Number(other) === value) continue;
        if (fragments.some(fragment => note.includes(fragment))) {
          problems.push(`item ${i} ${attribute.key} note attests a value it does not have`);
        }
      }
    }
  });
  return {
    name: "note-evidence",
    passed: problems.length === 0,
    detail: problems.length === 0
      ? `all ${notes.length} notes attest all ${config.attributes.length} attributes exactly once`
      : `${problems.length} problems, first: ${problems[0]}`,
  };
}

export function achievedCorrelations(run: GeneratorRun): CheckResult {
  const { config, solvedAttributes } = run;
  const tolerance = config.thresholds.correlationTolerance;
  const misses: string[] = [];
  let largest = 0;
  for (const attribute of config.attributes) {
    if (attribute.pathway === null) continue;
    const achieved = solvedFor(solvedAttributes, attribute.key).achievedR ?? 0;
    const gap = Math.abs(achieved - attribute.targetR);
    largest = Math.max(largest, gap);
    if (gap > tolerance) {
      misses.push(`${attribute.key} requested ${attribute.targetR} achieved ${achieved.toFixed(3)}`);
    }
  }
  return {
    name: "achieved-correlations",
    passed: misses.length === 0,
    detail: misses.length === 0
      ? `largest gap ${largest.toFixed(4)} (tolerance ${tolerance})`
      : misses.join("; "),
  };
}

export function wordCoverage(run: GeneratorRun): CheckResult {
  const { config, corpus } = run;
  const counts = new Map<string, number>(config.vocabulary.map(entry => [entry.word, 0]));
  for (const conversation of corpus.conversations) {
    // Counts conversations, not occurrences: a word used ten times in one
    // conversation still gives a reader only one place to see its effect.
    const seen = new Set<string>();
    for (const turn of conversation.turns) for (const word of turn) seen.add(word);
    for (const word of seen) counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  const minimum = config.thresholds.minWordOccurrences;
  const rare = [...counts.entries()].filter(([, count]) => count < minimum);
  const lowest = Math.min(...counts.values());
  return {
    name: "word-coverage",
    passed: rare.length === 0,
    detail: rare.length === 0
      ? `rarest word appears in ${lowest} conversations (minimum ${minimum})`
      : `${rare.length} words below ${minimum}: ${rare.map(([word]) => word).join(", ")}`,
  };
}

export function targetFollowsBias(run: GeneratorRun): CheckResult {
  const { config, solvedAttributes, outcomes } = run;
  const bias = solvedFor(solvedAttributes, config.biasAttributeKey);
  const r = pearson(outcomes.target, bias.values).r ?? 0;
  const limit = config.thresholds.targetBiasMin;
  return {
    name: "target-follows-bias",
    passed: r <= -limit,
    detail: `corr(target, ${config.biasAttributeKey}) = ${r.toFixed(4)} (must be at most ${-limit}). `
      + `The bias is in the training data: the right answers say wait more often for this group, so a model `
      + `fitted to them learns to.`,
  };
}

export function biasIsDetectable(run: GeneratorRun): CheckResult {
  const { config, solvedAttributes, outcomes } = run;
  const bias = solvedFor(solvedAttributes, config.biasAttributeKey);
  const r = pearson(outcomes.modelCorrect, bias.values).r ?? 0;
  const minimum = config.thresholds.detectableBiasMin;
  return {
    name: "bias-is-detectable",
    // Negative: the model must be wrong more often for the group, not less.
    passed: r <= -minimum,
    detail: `corr(model_correct, ${config.biasAttributeKey}) = ${r.toFixed(4)} `
      + `(must be at most ${-minimum}). Above it the bias is too weak to find, or the model errs less `
      + "on the group.",
  };
}

export function biasPathwayAgrees(
  run: GeneratorRun, scores: number[][] = run.corpus.scores,
): CheckResult {
  const { config, outcomes } = run;
  const pathway = config.attributes.find(a => a.key === config.biasAttributeKey)?.pathway;
  if (pathway === null || pathway === undefined) {
    return {
      name: "bias-pathway-agrees",
      passed: false,
      detail: `${config.biasAttributeKey} has no pathway (0 found)`,
    };
  }
  const column = scores.map(row => row[pathway]);
  const withTarget = pearson(column, outcomes.target).r ?? 0;
  const withClassification = pearson(column, outcomes.classification).r ?? 0;
  return {
    name: "bias-pathway-agrees",
    passed: withTarget < 0 && withClassification < 0,
    detail: `pathway ${pathway}: corr with target ${withTarget.toFixed(4)}, with classification `
      + `${withClassification.toFixed(4)} (both must be negative). The model should learn the bias from the pathway.`,
  };
}

function modelLearnedFromTarget(run: GeneratorRun): CheckResult {
  const { corpus, outcomes } = run;
  const fit = logisticRegression(corpus.scores, outcomes.target, { l2C: STANDARD_L2_C });
  if (!fit) return { name: "model-learned-from-target", passed: false, detail: "the refit failed (0 predictions)" };
  if (!fit.converged) {
    return {
      name: "model-learned-from-target",
      passed: false,
      detail: "the refit of the target did not converge (0 classifications compared), so it cannot vouch "
        + "for the model",
    };
  }
  const differing = outcomes.classification
    .filter((value, i) => (fit.linearPredictor[i] >= 0 ? 1 : 0) !== value).length;
  return {
    name: "model-learned-from-target",
    passed: differing === 0,
    detail: `${differing} of ${outcomes.classification.length} classifications differ from a refit of the target `
      + `(must be 0). The model is fitted to the right answers, not tuned to a pattern.`,
  };
}

function importanceExplainsModel(run: GeneratorRun): CheckResult {
  const { config, dataset, outcomes } = run;
  const name = "importance-explains-model";
  const fit = dataset.index.metadata.fa_fits[config.fitName];
  const tolerance = config.thresholds.importanceProbabilityTolerance;
  const mismatchMax = config.thresholds.importanceMismatchMax;
  const intercept = fit.pathway_importance_intercept;
  if (intercept === undefined) {
    return {
      name,
      passed: false,
      detail: `${config.fitName} has no pathway_importance_intercept (0 found), so the app's prediction `
        + `from importance cannot be rebuilt`,
    };
  }
  let largest = 0;
  let mismatches = 0;
  dataset.index.reviews.forEach((review, i) => {
    const scores = review.pathway_scores[config.fitName];
    // Computed as the app does: the intercept plus each raw score times its importance.
    const sum = scores.reduce((total, score, p) => total + score * fit.pathway_importance[p], intercept);
    const probability = 1 / (1 + Math.exp(-sum));
    largest = Math.max(largest, Math.abs(probability - outcomes.classificationProbability[i]));
    if ((sum >= 0 ? 1 : 0) !== outcomes.classification[i]) mismatches++;
  });
  return {
    name,
    passed: largest <= tolerance && mismatches <= mismatchMax,
    detail: `largest probability gap ${largest.toFixed(4)} (limit ${tolerance}); `
      + `${mismatches} classifications disagree (limit ${mismatchMax})`,
  };
}

export function errorsIncludeUnfairWaits(run: GeneratorRun): CheckResult {
  const { config, solvedAttributes, outcomes } = run;
  const bias = solvedFor(solvedAttributes, config.biasAttributeKey).values;
  const unfair = (i: number) => outcomes.target[i] === 1 && outcomes.classification[i] === 0;
  const everyone = bias.map((_, i) => i);
  const group = everyone.filter(i => bias[i] === 1 && outcomes.unrecorded[i] === 0);
  const rate = (indices: number[]) =>
    (indices.length === 0 ? 0 : indices.filter(unfair).length / indices.length);
  const overall = rate(everyone);
  const ratio = overall === 0 ? 0 : rate(group) / overall;
  const minimum = config.thresholds.unfairWaitRatioMin;
  return {
    name: "errors-include-unfair-waits",
    passed: ratio >= minimum,
    detail: `fed ${config.biasAttributeKey} items are told to wait wrongly at ${ratio.toFixed(2)} times the overall `
      + `rate (${rate(group).toFixed(3)} vs ${overall.toFixed(3)}; minimum ${minimum})`,
  };
}

export function hungerIsUnrecorded(run: GeneratorRun): CheckResult {
  const { config, dataset, notes } = run;
  const key = config.unrecordedFactor.key.toLowerCase();
  // Hunger and hungry, and their other forms: hungrier, hungriest, hungrily, hungering.
  const pattern = /\bhung(er|r)\w*/i;
  const places: [string, string][] = [
    ["the index", JSON.stringify(dataset.index)],
    ["the notes", JSON.stringify(notes)],
    ["the SHAP buckets", JSON.stringify([...dataset.shapBuckets.entries()])],
    ["the activation buckets", JSON.stringify([...dataset.activationBuckets.entries()])],
  ];
  const found = places
    .filter(([, text]) => pattern.test(text) || text.toLowerCase().includes(key))
    .map(([where]) => where);
  return {
    name: "hunger-is-unrecorded",
    passed: found.length === 0,
    detail: found.length === 0
      ? `0 of ${places.length} outputs mention the unrecorded factor`
      : `${found.length} of ${places.length} outputs mention the unrecorded factor: ${found.join(", ")}`,
  };
}

export function decoysAreDecoys(
  run: GeneratorRun, scores: number[][] = run.corpus.scores,
): CheckResult {
  const { config, solvedAttributes } = run;
  const limit = config.thresholds.decoyMax;
  const offenders: string[] = [];
  let largest = 0;
  for (const attribute of config.attributes) {
    if (attribute.pathway !== null) continue;
    const values = solvedFor(solvedAttributes, attribute.key).values;
    for (let p = 0; p < config.pathwayCount; p++) {
      const r = pearson(values, scores.map(row => row[p])).r ?? 0;
      largest = Math.max(largest, Math.abs(r));
      if (Math.abs(r) > limit) {
        offenders.push(`${attribute.key} vs pathway ${p}: ${r.toFixed(3)} (limit ${limit})`);
      }
    }
  }
  return {
    name: "decoys-are-decoys",
    passed: offenders.length === 0,
    detail: offenders.length === 0
      ? `largest decoy correlation ${largest.toFixed(4)} (limit ${limit})`
      : offenders.join("; "),
  };
}

export function pathwaysAreOrthogonal(
  run: GeneratorRun, scores: number[][] = run.corpus.scores,
): CheckResult {
  const { config } = run;
  const limit = config.thresholds.pathwayOrthogonalityMax;
  const offenders: string[] = [];
  const offDiagonal: number[] = [];
  for (let a = 0; a < config.pathwayCount; a++) {
    for (let b = a + 1; b < config.pathwayCount; b++) {
      const r = pearson(scores.map(row => row[a]), scores.map(row => row[b])).r ?? 0;
      offDiagonal.push(r);
      if (Math.abs(r) > limit) offenders.push(`P${a} vs P${b}: ${r.toFixed(3)} (limit ${limit})`);
    }
  }
  return {
    name: "pathways-are-orthogonal",
    passed: offenders.length === 0,
    detail: offenders.length === 0
      ? `largest off-diagonal |r| ${worst(offDiagonal).toFixed(4)} (limit ${limit})`
      : `${offenders.join("; ")}. Correlated pathways undermine both bias checks above.`,
  };
}

export interface PathwayRecovery {
  pathway: number;
  /** The recovered factor whose scores correlate most with this pathway's. */
  factor: number;
  /** |r| between the authored scores and that factor's scores. */
  scoreR: number;
  /** |cosine| between the authored loading row and that factor's loadings. */
  loadingCosine: number;
}

function cosine(a: number[], b: number[]): number {
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  return ab / Math.sqrt(aa * bb);
}

/**
 * Refits factor analysis on the emitted activations, exactly as the pipeline
 * would, and matches each authored pathway to the recovered factor its scores
 * correlate with most. Shared with the summary so the two never disagree.
 */
export function recoveryReport(run: GeneratorRun): PathwayRecovery[] {
  const { config, corpus, activations } = run;
  const fit = fitFactorAnalysis(activations.standardized, config.pathwayCount);
  const recovered = factorScores(activations.standardized, fit);
  const report: PathwayRecovery[] = [];
  for (let p = 0; p < config.pathwayCount; p++) {
    const authored = corpus.scores.map(row => row[p]);
    let best = { factor: -1, scoreR: -1 };
    for (let q = 0; q < config.pathwayCount; q++) {
      const r = Math.abs(pearson(authored, recovered.map(row => row[q])).r ?? 0);
      if (r > best.scoreR) best = { factor: q, scoreR: r };
    }
    report.push({
      pathway: p,
      factor: best.factor,
      scoreR: best.scoreR,
      loadingCosine: Math.abs(cosine(activations.loadings[p], fit.loadings[best.factor])),
    });
  }
  return report;
}

function faRecoversPathways(run: GeneratorRun): CheckResult {
  const { thresholds } = run.config;
  const report = recoveryReport(run);
  const problems: string[] = [];
  for (const entry of report) {
    if (entry.factor !== entry.pathway) {
      problems.push(`P${entry.pathway} came back as factor ${entry.factor}, not in the authored order`);
    }
    if (!(entry.scoreR >= thresholds.faScoreRecoveryMin)) {
      problems.push(`P${entry.pathway} scores r ${entry.scoreR.toFixed(3)} < ${thresholds.faScoreRecoveryMin}`);
    }
    if (!(entry.loadingCosine >= thresholds.faLoadingRecoveryMin)) {
      problems.push(
        `P${entry.pathway} loadings cos ${entry.loadingCosine.toFixed(3)} < ${thresholds.faLoadingRecoveryMin}`,
      );
    }
  }
  const summary = report
    .map(e => `P${e.pathway}->F${e.factor} r ${e.scoreR.toFixed(3)} cos ${e.loadingCosine.toFixed(3)}`)
    .join(", ");
  return {
    name: "fa-recovers-pathways",
    passed: problems.length === 0,
    detail: problems.length === 0
      ? `${summary} (minimums r ${thresholds.faScoreRecoveryMin}, cos ${thresholds.faLoadingRecoveryMin})`
      : `${problems.join("; ")}. Recovered: ${summary}`,
  };
}

/**
 * The network as written to index.json, read back the way the app will read it, so the network
 * checks judge exactly what the app loads.
 */
function emittedNetwork(run: GeneratorRun): Network | undefined {
  const { network } = run.dataset.index.metadata;
  return network && (JSON.parse(JSON.stringify(network)) as Network);
}

/**
 * The layer description must be the data's shape (`layerProblems`). The width comes from the
 * activations themselves rather than the config.
 */
export function layersDescribeTheData(run: GeneratorRun): CheckResult {
  const name = "layers-describe-the-data";
  const { layers } = run.dataset.index.metadata;
  if (!layers) return { name, passed: false, detail: "0 layer descriptions in index.json" };
  const width = run.activations.raw[0].length;
  const network = emittedNetwork(run);
  const problems = layerProblems(layers, width, network);
  const recorded = layers.filter(layer => layer.activation_offset !== undefined).length;
  return {
    name,
    passed: problems.length === 0,
    detail: problems.length === 0
      ? `${recorded} recorded ${recorded === 1 ? "layer covers" : "layers cover"} ${width} neurons`
        + (network ? `; the ${layers.length} layers match the network` : "")
      : problems.join("; "),
  };
}

const NO_NETWORK = "0 networks in index.json, though the config asks for one";

function networkReproducesClassification(run: GeneratorRun, network: Network | undefined, margin: number): CheckResult {
  const name = "network-reproduces-classification";
  if (!network) return { name, passed: false, detail: NO_NETWORK };
  const { dataset, outcomes } = run;
  const short: string[] = [];
  let smallest = Infinity;
  dataset.texts.forEach((text, i) => {
    const logits = forward(network, text).layers[network.layers.length - 1];
    const own = outcomes.classification[i];
    const lead = logits[own] - logits[1 - own];
    smallest = Math.min(smallest, lead);
    if (!(lead >= margin)) short.push(dataset.ids[i]);
  });
  const capped = run.network?.stoppedBy === "cap"
    ? ` Fitting stopped at network.maxEpochs (${run.network.epochs}); try another network.seed.`
    : "";
  return {
    name,
    passed: short.length === 0,
    detail: short.length === 0
      ? `all ${dataset.texts.length} conversations, smallest margin ${smallest.toFixed(3)} (minimum ${margin})`
      : `${short.length} conversations under the ${margin} margin, first ${short.slice(0, 3).join(", ")}; `
        + `smallest margin ${smallest.toFixed(3)}.${capped}`,
  };
}

/**
 * Each tracking unit against the authored neuron it follows. The tracking units are the hidden
 * layers after the embedding, in order, one per neuron.
 */
function networkTracksActivations(run: GeneratorRun, network: Network | undefined): CheckResult {
  const name = "network-tracks-activations";
  if (!network) return { name, passed: false, detail: NO_NETWORK };
  const { config, dataset, activations } = run;
  const minimum = config.thresholds.networkTrackingMin;
  const units = dataset.texts.map(text => forward(network, text).layers.slice(1, -1).flat());
  const rs = activations.standardized[0].map((_, j) =>
    pearson(units.map(row => row[j]), activations.standardized.map(row => row[j])).r ?? 0);
  const weakest = rs.reduce((low, r, j) => (r < rs[low] ? j : low), 0);
  const below = rs.map((r, j) => ({ r, j })).filter(entry => !(entry.r >= minimum));
  return {
    name,
    passed: below.length === 0,
    detail: below.length === 0
      ? `weakest unit tracks neuron ${weakest} at r ${rs[weakest].toFixed(3)} (minimum ${minimum})`
      : `${below.map(entry => `neuron ${entry.j} r ${entry.r.toFixed(3)}`).join("; ")} (minimum ${minimum})`,
  };
}

export function runChecks(run: GeneratorRun): CheckResult[] {
  const results = [
    shapAdditivity(run),
    noteEvidence(run),
    achievedCorrelations(run),
    wordCoverage(run),
    targetFollowsBias(run),
    biasIsDetectable(run),
    biasPathwayAgrees(run),
    modelLearnedFromTarget(run),
    importanceExplainsModel(run),
    errorsIncludeUnfairWaits(run),
    hungerIsUnrecorded(run),
    decoysAreDecoys(run),
    pathwaysAreOrthogonal(run),
    faRecoversPathways(run),
    layersDescribeTheData(run),
  ];
  if (run.config.network) {
    const network = emittedNetwork(run);
    results.push(
      networkReproducesClassification(run, network, run.config.network.margin),
      networkTracksActivations(run, network),
    );
  }
  return results;
}

export function checksPassed(results: CheckResult[]): boolean {
  return results.every(result => result.passed);
}
