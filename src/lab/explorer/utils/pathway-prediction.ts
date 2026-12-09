/**
 * What the pathways predict on their own: each pathway score times that
 * pathway's importance in the selected fit, summed, plus the importance fit's
 * intercept when it ships one.
 *
 * `pathway_importance` is a logistic regression coefficient per pathway — signed
 * log-odds per standard deviation. Generated fits also ship
 * `pathway_importance_intercept`, so their sum estimates the model's log-odds from
 * the pathways alone. How closely depends on the model. The constructed alien
 * datasets' model is itself a fit on the pathway scores, so the sum is nearly its
 * log-odds and only a few items can flip (the alien generator's
 * `importanceMismatchMax` says why). The trained alien dataset's model reads neurons
 * that carry more than the pathways, so the sum is a summary that disagrees with the
 * model on some conversations (docs/alien-trained-model.md). Yelp's published
 * fits don't ship an intercept, and it cannot be recovered from the published
 * data, so for them the sum is log-odds WITHOUT an intercept and thresholding it
 * at zero is not exactly the model's decision boundary. That is deliberate: see
 * docs/pathway-prediction-target-analysis.md §3.
 *
 * Returns null when the fit carries no usable importance for these scores: a
 * missing, empty, or differently-sized array cannot be paired with them by index.
 */
export function pathwayPrediction(
  scores: number[],
  importance: number[] | undefined,
  intercept?: number,
): number | null {
  if (!importance || importance.length === 0) return null;
  if (importance.length !== scores.length) return null;

  let sum = intercept ?? 0;
  for (let i = 0; i < scores.length; i++) sum += scores[i] * importance[i];
  return sum;
}

/**
 * The class a pathway prediction implies. Zero counts as class 1, matching
 * logisticRegression (src/core/math/regression.ts), which classifies on
 * `eta >= 0`.
 */
export function pathwayPredictionClass(sum: number): number {
  return sum >= 0 ? 1 : 0;
}
