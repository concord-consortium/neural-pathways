import { AttributeType } from "../../../core/types/attributes";

export interface WordEffect {
  word: string;
  scores: number[];
}

export type ScaleMode = "shared" | "per-pathway";

export type WordColorMode = "score" | "impact";

export type WordScaleScope = "per-pathway" | "full-item";

export interface ScaleExtents {
  shared: [number, number];
  perPathway: [number, number][];
}

/** The Explorer's views, in toggle order. The type comes from the list, so a view can't be in one and not the other. */
export const VIEW_MODES = ["explore", "correlations", "fields", "network"] as const;
export type ViewMode = typeof VIEW_MODES[number];

/**
 * One column of numbers aligned across an item list — either an external
 * attribute or a pathway. The correlation matrix treats both uniformly, which
 * is what lets a single grid cover attribute x pathway, attribute x attribute,
 * and pathway x pathway.
 */
export interface Series {
  key: string;
  label: string;
  kind: "attribute" | "pathway";
  /** Present only for attributes; describes how the dataset declares the values. */
  attributeType?: AttributeType;
  /**
   * Display labels for individual values, carried from the attribute definition.
   * Absent for pathways and for attributes whose numbers speak for themselves;
   * consumers fall back to the raw value.
   */
  valueLabels?: Record<number, string>;
  description: string;
  /**
   * Carried from the attribute definition; see `excludeFromRegression` in
   * src/core/types/attributes.ts for why an attribute would set it.
   */
  excludeFromRegression?: boolean;
  /** One entry per item, aligned by index. null means missing. */
  values: (number | null)[];
}
