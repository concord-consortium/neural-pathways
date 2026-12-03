import { S3Item } from "../../../core/types/s3-data";
import { ActiveDataset } from "../../shared/datasets/dataset-config";
import { pathwayPrediction, pathwayPredictionClass } from "./pathway-prediction";

export interface FlatItem {
  text: string;
  target_label: string | null;
  name?: string;
  city?: string;
  state?: string;
  stars?: number;
  review_stars?: number;
  categories?: string;
  reconstruction_r2?: number;
  has_word_scores: boolean;
  classification_label?: string;
  classification_probability?: number;
  pathway_prediction?: number;
  pathway_prediction_label?: string;
  pathway_prediction_matches?: boolean;
  // Pathway scores (pathway_0, pathway_1, ...) and attribute values are added
  // dynamically, so the index signature covers every value type used above.
  [key: string]: string | number | boolean | null | undefined;
}

export function flattenItem(
  item: S3Item,
  fitName: string,
  dataset: ActiveDataset,
  pathwayImportance?: number[],
  pathwayImportanceIntercept?: number,
): FlatItem {
  const scores = item.pathway_scores[fitName] ?? [];
  const flat: FlatItem = {
    text: item.text,
    target_label: item.target_label,
    name: item.name,
    city: item.city,
    state: item.state,
    stars: item.stars,
    review_stars: item.review_stars,
    categories: item.categories,
    has_word_scores: item.has_shap?.includes(fitName) ?? false,
  };
  const r2 = item.reconstruction_r2?.[fitName];
  if (r2 != null) flat.reconstruction_r2 = r2;
  if (item.classification != null) {
    flat.classification_label = dataset.config.classificationLabels[item.classification]
      ?? String(item.classification);
    flat.classification_probability = item.classification_probability;
  }
  // What the pathways predict on their own, and whether that agrees with the
  // model. Absent — rather than zero or false — whenever the fit carries no
  // usable importance, so a query can never match an item on a value that was
  // never computed.
  const prediction = pathwayPrediction(scores, pathwayImportance, pathwayImportanceIntercept);
  if (prediction != null) {
    const predictedClass = pathwayPredictionClass(prediction);
    flat.pathway_prediction = prediction;
    flat.pathway_prediction_label = dataset.config.classificationLabels[predictedClass]
      ?? String(predictedClass);
    if (item.classification != null) {
      flat.pathway_prediction_matches = predictedClass === item.classification;
    }
  }
  for (let i = 0; i < scores.length; i++) {
    flat[`pathway_${i}`] = scores[i];
  }
  // Attributes are written last. An attribute may deliberately alias an existing
  // numeric field (stars, review_stars); the value is identical, so this is a no-op.
  for (const attr of dataset.attributes) {
    const value = dataset.getAttributeValue(item, attr.key);
    if (value != null) {
      flat[attr.key] = value;
    }
  }
  return flat;
}
