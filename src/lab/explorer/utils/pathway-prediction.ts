/**
 * What the pathways predict on their own: each pathway score times that
 * pathway's importance in the selected fit, summed, plus the importance fit's
 * intercept when it ships one.
 *
 * `pathway_importance` is a logistic regression coefficient per pathway — signed
 * log-odds per standard deviation. Generated fits also ship
 * `pathway_importance_intercept`, so their sum is nearly the model's log-odds and
 * thresholding it at zero is nearly its decision boundary. Not exactly: importance
 * is a penalized fit, so it is slightly shrunk, and a few borderline conversations,
 * whose probability sits close to 0.5, can flip. Yelp's published fits don't
 * ship an intercept, and it cannot be recovered from the published data, so for
 * them the sum is log-odds WITHOUT an intercept and thresholding it at zero is not
 * exactly the model's decision boundary. That is deliberate: on the yelp test
 * split the corrected variants agree with this one on at least 99.7% of reviews.
 * See docs/superpowers/specs/2026-09-11-pathway-prediction-design.md.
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
