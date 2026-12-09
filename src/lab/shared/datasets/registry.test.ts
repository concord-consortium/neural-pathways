import { DATASETS, DATASET_LIST, DEFAULT_DATASET_ID, datasetFromId } from "./registry";

describe("datasetFromId", () => {
  it("returns the named dataset", () => {
    expect(datasetFromId("alien").id).toBe("alien");
  });

  it("falls back to the default for undefined", () => {
    expect(datasetFromId(undefined).id).toBe(DEFAULT_DATASET_ID);
  });

  it("falls back to the default for an unknown id rather than throwing", () => {
    // A mistyped link should show something, not a dead page.
    expect(datasetFromId("yelpp").id).toBe(DEFAULT_DATASET_ID);
  });

  it("lists every dataset", () => {
    expect(Object.keys(DATASETS).sort()).toEqual(["alien", "alien3", "alien3-trained", "yelp"]);
  });

  it("lists the trained alien dataset after the constructed ones", () => {
    expect(DATASET_LIST.map(d => d.id)).toEqual(["yelp", "alien", "alien3", "alien3-trained"]);
    expect(datasetFromId("alien3-trained").baseUrl).toBe("https://models-resources.s3.amazonaws.com/neural-pathways/data/alien-3-trained/v1/");
  });

  it("keeps DATASET_LIST (the dropdown) in agreement with DATASETS (the #dataset= lookup)", () => {
    // A dataset present in only one of the two would either be unreachable
    // from the dropdown, or offered by the dropdown and then silently
    // rewritten to the default by datasetFromId. DATASET_LIST is derived
    // from DATASETS specifically to make that impossible; this pins it.
    expect(DATASET_LIST).toEqual(Object.values(DATASETS));
    expect(DATASET_LIST.map(d => d.id).sort()).toEqual(Object.keys(DATASETS).sort());
  });
});
