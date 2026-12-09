import { pearson } from "../../src/core/math/statistics";
import { solvedFor } from "../alien/attributes";
import { CheckResult } from "../alien/checks";
import { OutcomeSummary } from "../alien/outcomes";
import { importanceAgreement } from "./checks";
import { TrainedRun } from "./pipeline";

function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function pad(text: string, width: number): string {
  return text.length >= width ? text : text + " ".repeat(width - text.length);
}

function rates(label: string, achieved: OutcomeSummary, biasKey: string): string {
  return `  ${pad(label, 22)}accuracy ${percent(1 - achieved.overallErrorRate)}  `
    + `error ${biasKey}=1 ${percent(achieved.errorRateWhenBiasOn)}  `
    + `${biasKey}=0 ${percent(achieved.errorRateWhenBiasOff)}`;
}

export function formatTrainedSummary(run: TrainedRun, checks: CheckResult[]): string {
  const { config, corpus, solvedAttributes, pathwayScores, outcomes, worldOutcomes, aligned, dataset } = run;
  const lines: string[] = [];

  lines.push(`trained alien dataset — seed ${config.seed}, ${dataset.index.reviews.length} conversations`);
  lines.push(`output ${config.outputDir}, fit "${config.fitName}"`);
  lines.push(`encoder seed ${config.encoder.seed}`);
  lines.push("");

  lines.push("classification (the bias attribute on and off)");
  lines.push(rates("trained model", outcomes.achieved, config.biasAttributeKey));
  lines.push(rates("world-outcomes model", worldOutcomes.achieved, config.biasAttributeKey));
  lines.push("");

  lines.push("pathways");
  lines.push(`  recovery r         ${aligned.scoreR.map((r, p) => `P${p} ${r.toFixed(3)}`).join("  ")}`);
  const shares = aligned.fit.explainedVariancePerFactor.slice(0, config.pathwayCount);
  lines.push(`  explained variance ${shares.map((share, p) => `P${p} ${share.toFixed(3)}`).join("  ")}  `
    + `total ${aligned.fit.explainedVarianceTotal.toFixed(3)}`);
  const agreement = importanceAgreement(run);
  lines.push(`  importance agrees  ${agreement
    ? `${percent(agreement.agreeing / agreement.total)} (${agreement.total - agreement.agreeing} disagree)`
    : "no importance intercept"}`);
  lines.push("");

  lines.push("attributes, r with the authored pathway and with the trained pathway");
  for (const attribute of config.attributes) {
    if (attribute.pathway === null) continue;
    const values = solvedFor(solvedAttributes, attribute.key).values;
    const authored = pearson(values, corpus.scores.map(row => row[attribute.pathway as number])).r ?? 0;
    const trained = pearson(values, pathwayScores.map(row => row[attribute.pathway as number])).r ?? 0;
    lines.push(`  ${pad(attribute.key, 20)}P${attribute.pathway}  authored ${authored.toFixed(3)}  `
      + `trained ${trained.toFixed(3)}  target ${attribute.targetR}`);
  }
  lines.push("");

  lines.push("self-checks");
  for (const check of checks) {
    lines.push(`  ${check.passed ? "PASS" : "FAIL"}  ${pad(check.name, 36)}${check.detail}`);
  }
  return lines.join("\n");
}
