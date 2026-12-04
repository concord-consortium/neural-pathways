import { logisticRegression, STANDARD_L2_C } from "../../src/core/math/regression";
import { pearson } from "../../src/core/math/statistics";
import { forward, predictedClass } from "../../src/core/network/forward";
import { Network } from "../../src/core/network/network";
import { solvedFor } from "../alien/attributes";
import {
  CheckResult, biasIsDetectable, biasPathwayAgrees, decoysAreDecoys, errorsIncludeUnfairWaits,
  achievedCorrelations, hungerIsUnrecorded, layersDescribeTheData, noteEvidence, pathwaysAreOrthogonal,
  shapAdditivity, targetFollowsBias, wordCoverage,
} from "../alien/checks";
import { fitFactorAnalysis } from "../alien/factor-analysis";
import { alignFactors } from "./model";
import { TrainedRun } from "./pipeline";

function column(rows: number[][], j: number): number[] {
  return rows.map(row => row[j]);
}

function modelLearnedFromTarget(run: TrainedRun): CheckResult {
  const name = "model-learned-from-target";
  const { activations, outcomes } = run;
  const fit = logisticRegression(activations.raw, outcomes.target, { l2C: STANDARD_L2_C });
  if (!fit) return { name, passed: false, detail: "the refit failed (0 classifications compared)" };
  if (!fit.converged) {
    return { name, passed: false, detail: "the refit of the target did not converge (0 classifications compared)" };
  }
  const differing = outcomes.classification
    .filter((value, i) => (fit.linearPredictor[i] >= 0 ? 1 : 0) !== value).length;
  return {
    name,
    passed: differing === 0,
    detail: `${differing} of ${outcomes.classification.length} classifications differ from a refit of the target `
      + `on the emitted neurons (must be 0)`,
  };
}

/** How many conversations the app's importance sum classifies as the model does, from the emitted index. */
export function importanceAgreement(run: TrainedRun): { agreeing: number; total: number } | undefined {
  const { config, dataset, outcomes } = run;
  const fit = dataset.index.metadata.fa_fits[config.fitName];
  const intercept = fit.pathway_importance_intercept;
  if (intercept === undefined) return undefined;
  let agreeing = 0;
  dataset.index.reviews.forEach((review, i) => {
    // The app's sum: the intercept plus each score times its importance.
    const sum = review.pathway_scores[config.fitName]
      .reduce((total, score, p) => total + score * fit.pathway_importance[p], intercept);
    if ((sum >= 0 ? 1 : 0) === outcomes.classification[i]) agreeing++;
  });
  return { agreeing, total: dataset.index.reviews.length };
}

function importanceExplainsModel(run: TrainedRun): CheckResult {
  const name = "importance-explains-model";
  const agreement = importanceAgreement(run);
  if (!agreement) {
    return { name, passed: false, detail: `${run.config.fitName} has no pathway_importance_intercept (0 found)` };
  }
  const minimum = run.config.trainedThresholds.importanceAgreementMin;
  const share = agreement.agreeing / agreement.total;
  return {
    name,
    passed: share >= minimum,
    detail: `importance agrees with the model on ${(share * 100).toFixed(1)}% of conversations `
      + `(minimum ${(minimum * 100).toFixed(1)}%); ${agreement.total - agreement.agreeing} disagree`,
  };
}

/** Refits factor analysis on what the dataset emits: the raw neurons, standardized with the emitted scaler. */
function recoveredAlignment(run: TrainedRun) {
  const { activations, corpus } = run;
  const standardized = activations.raw.map(row =>
    row.map((value, j) => (value - activations.scalerMean[j]) / activations.scalerScale[j]));
  const fit = fitFactorAnalysis(standardized, run.config.pathwayCount);
  return alignFactors(fit, standardized, corpus.scores);
}

function faRecoversPathways(run: TrainedRun): CheckResult {
  const name = "fa-recovers-pathways";
  const minimum = run.config.thresholds.faScoreRecoveryMin;
  const { factorFor, scoreR } = recoveredAlignment(run);
  const mixed = scoreR.map((r, p) => ({ r, p })).filter(entry => !(entry.r >= minimum));
  const distinct = new Set(factorFor).size === factorFor.length;
  const summary = scoreR.map((r, p) => `P${p}->F${factorFor[p]} r ${r.toFixed(3)}`).join(", ");
  const passed = mixed.length === 0 && distinct;
  return {
    name,
    passed,
    detail: passed
      ? `${summary} (minimum r ${minimum})`
      : `mixed pathways: ${mixed.map(entry => `P${entry.p} r ${entry.r.toFixed(3)} < ${minimum}`).join("; ")}`
        + `${distinct ? "" : "; two pathways share a factor"}. Recovered: ${summary}`,
  };
}

function attributesFollowTrainedPathways(run: TrainedRun): CheckResult {
  const name = "attributes-follow-trained-pathways";
  const { config, solvedAttributes, pathwayScores } = run;
  const minimum = config.trainedThresholds.biasAttributeMin;
  const problems: string[] = [];
  const parts: string[] = [];
  for (const attribute of config.attributes) {
    if (attribute.pathway === null || attribute.targetR === 0) continue;
    const values = solvedFor(solvedAttributes, attribute.key).values;
    const r = pearson(values, column(pathwayScores, attribute.pathway)).r ?? 0;
    parts.push(`${attribute.key} r ${r.toFixed(3)} (target ${attribute.targetR})`);
    if (Math.sign(r) !== Math.sign(attribute.targetR)) {
      problems.push(`${attribute.key} r ${r.toFixed(3)} is not in the direction of its target ${attribute.targetR}`);
    }
    if (attribute.key === config.biasAttributeKey && !(Math.abs(r) >= minimum)) {
      problems.push(`${attribute.key} |r| ${Math.abs(r).toFixed(3)} < ${minimum}`);
    }
  }
  return {
    name,
    passed: problems.length === 0,
    detail: problems.length === 0 ? parts.join("; ") : `${problems.join("; ")}. Measured: ${parts.join("; ")}`,
  };
}

function networkIsTheModel(run: TrainedRun): CheckResult {
  const name = "network-is-the-model";
  const emitted = run.dataset.index.metadata.network;
  if (!emitted) return { name, passed: false, detail: "0 networks in index.json" };
  const network = JSON.parse(JSON.stringify(emitted)) as Network;
  const tolerance = run.config.trainedThresholds.networkTolerance;
  let wrong = 0;
  let gap = 0;
  run.dataset.texts.forEach((text, i) => {
    const pass = forward(network, text);
    if (predictedClass(pass) !== run.outcomes.classification[i]) wrong++;
    pass.layers[0].forEach((value, j) => {
      gap = Math.max(gap, Math.abs(value - run.activations.raw[i][j]));
    });
  });
  return {
    name,
    passed: wrong === 0 && gap <= tolerance,
    detail: `${wrong} of ${run.dataset.texts.length} classifications differ from the network's forward pass `
      + `(must be 0); largest first-layer gap ${gap.toExponential(2)} (limit ${tolerance.toExponential(2)})`,
  };
}

export function runTrainedChecks(run: TrainedRun): CheckResult[] {
  return [
    shapAdditivity(run),
    noteEvidence(run),
    achievedCorrelations(run),
    wordCoverage(run),
    targetFollowsBias(run),
    biasIsDetectable(run),
    errorsIncludeUnfairWaits(run),
    hungerIsUnrecorded(run),
    biasPathwayAgrees(run, run.pathwayScores),
    decoysAreDecoys(run, run.pathwayScores),
    // On the authored averaged scores, which build the world. Factor-analysis scores are uncorrelated
    // by construction, so on the trained scores this check couldn't fail.
    pathwaysAreOrthogonal(run),
    modelLearnedFromTarget(run),
    importanceExplainsModel(run),
    faRecoversPathways(run),
    attributesFollowTrainedPathways(run),
    networkIsTheModel(run),
    layersDescribeTheData(run),
  ];
}
