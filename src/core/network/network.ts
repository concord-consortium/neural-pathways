/** One fully connected layer. */
export interface NetworkLayer {
  /** [out][in]: row j holds the weights into unit j. */
  weights: readonly (readonly number[])[];
  biases: readonly number[];
  activation: "tanh" | "linear";
}

/** A small feed-forward network whose input is a text's vocabulary words, counted or as shares. */
export interface Network {
  /** The input words, in input order. */
  vocabulary: readonly string[];
  /**
   * What the network is fed for a text: "counts" feeds `wordCounts`, "shares" feeds `wordShares`
   * (forward.ts). Absent means "counts".
   */
  input?: "counts" | "shares";
  layers: readonly NetworkLayer[];
}
