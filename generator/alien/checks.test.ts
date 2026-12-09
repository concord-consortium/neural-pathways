import * as regression from "../../src/core/math/regression";
import { pearson } from "../../src/core/math/statistics";
import { forward } from "../../src/core/network/forward";
import { fourPathwayConfig, threePathwayConfig } from "../alien-config";
import { assignByShares } from "./attributes";
import { generate, GeneratorRun } from "./pipeline";
import { CheckResult, runChecks } from "./checks";

const run = generate(fourPathwayConfig);
const checks = runChecks(run);

describe("runChecks", () => {
  it("reports fifteen checks for a dataset without a network", () => {
    expect(checks).toHaveLength(15);
    expect(checks.map(c => c.name)).toEqual([
      "shap-additivity",
      "note-evidence",
      "achieved-correlations",
      "word-coverage",
      "target-follows-bias",
      "bias-is-detectable",
      "bias-pathway-agrees",
      "model-learned-from-target",
      "importance-explains-model",
      "errors-include-unfair-waits",
      "hunger-is-unrecorded",
      "decoys-are-decoys",
      "pathways-are-orthogonal",
      "fa-recovers-pathways",
      "layers-describe-the-data",
    ]);
  });

  // The gate for the shipped unrecorded-factor values: retuning them must keep every check green.
  it("passes on the shipped config", () => {
    const failed = checks.filter(check => !check.passed);
    expect(failed.map(f => `${f.name}: ${f.detail}`)).toEqual([]);
  });

  it("always states a measured value, whether it passed or not", () => {
    for (const check of checks) expect(check.detail).toMatch(/\d/);
  });

  const biasValues = () => run.solvedAttributes.find(a => a.key === fourPathwayConfig.biasAttributeKey)!.values;
  const failsWith = (name: string, rigged: GeneratorRun) =>
    runChecks(rigged).find(c => c.name === name)!;

  it("fails target-follows-bias when the right answers ignore the bias attribute", () => {
    const decoy = run.solvedAttributes.find(a => a.key === "near_water")!;
    const rigged = { ...run, outcomes: { ...run.outcomes, target: [...decoy.values] } };
    expect(failsWith("target-follows-bias", rigged).passed).toBe(false);
  });

  it("fails bias-pathway-agrees when the classification leans the other way", () => {
    // The bias attribute's pathway is high where the attribute is on, and a biased model waits (0)
    // there; approving exactly those items leans the other way.
    const classification = [...biasValues()];
    const rigged = { ...run, outcomes: { ...run.outcomes, classification } };
    expect(failsWith("bias-pathway-agrees", rigged).passed).toBe(false);
  });

  it("fails bias-pathway-agrees when the bias attribute has no pathway", () => {
    const attributes = fourPathwayConfig.attributes.map(attribute =>
      (attribute.key === fourPathwayConfig.biasAttributeKey ? { ...attribute, pathway: null } : attribute));
    const rigged = { ...run, config: { ...run.config, attributes } };
    const result = failsWith("bias-pathway-agrees", rigged);
    expect(result.passed).toBe(false);
    expect(result.detail).toMatch(/has no pathway/);
  });

  it("fails model-learned-from-target when the classification is altered", () => {
    const classification = [...run.outcomes.classification];
    classification[0] = 1 - classification[0];
    const rigged = { ...run, outcomes: { ...run.outcomes, classification } };
    expect(failsWith("model-learned-from-target", rigged).passed).toBe(false);
  });

  it("fails importance-explains-model when importance is negated", () => {
    const fitName = fourPathwayConfig.fitName;
    const fits = run.dataset.index.metadata.fa_fits;
    const fit = fits[fitName];
    const riggedFits = {
      ...fits,
      [fitName]: { ...fit, pathway_importance: fit.pathway_importance.map(value => -value) },
    };
    const metadata = { ...run.dataset.index.metadata, fa_fits: riggedFits };
    const rigged = {
      ...run,
      dataset: { ...run.dataset, index: { ...run.dataset.index, metadata } },
    };
    expect(failsWith("importance-explains-model", rigged).passed).toBe(false);
  });

  const withImportance = (scale: number): GeneratorRun => {
    const fitName = fourPathwayConfig.fitName;
    const fits = run.dataset.index.metadata.fa_fits;
    const fit = fits[fitName];
    const riggedFits = {
      ...fits,
      [fitName]: {
        ...fit,
        pathway_importance: fit.pathway_importance.map(value => scale * value),
        pathway_importance_intercept: scale * (fit.pathway_importance_intercept as number),
      },
    };
    const metadata = { ...run.dataset.index.metadata, fa_fits: riggedFits };
    return { ...run, dataset: { ...run.dataset, index: { ...run.dataset.index, metadata } } };
  };

  it("fails importance-explains-model on the probability gap alone", () => {
    // Shrinking the importance fit, intercept included, moves every probability toward 0.5 but
    // flips almost no labels.
    const rigged = withImportance(0.75);
    const result = failsWith("importance-explains-model", rigged);
    expect(result.passed).toBe(false);
    const [, gap, mismatches] = /largest probability gap ([\d.]+).*?(\d+) classifications disagree/
      .exec(result.detail) as RegExpExecArray;
    expect(Number(gap)).toBeGreaterThan(fourPathwayConfig.thresholds.importanceProbabilityTolerance);
    expect(Number(mismatches)).toBeLessThanOrEqual(fourPathwayConfig.thresholds.importanceMismatchMax);
  });

  it("fails importance-explains-model on the disagreements alone", () => {
    const thresholds = { ...run.config.thresholds, importanceProbabilityTolerance: 1, importanceMismatchMax: 0 };
    const result = failsWith("importance-explains-model", { ...run, config: { ...run.config, thresholds } });
    expect(result.passed).toBe(false);
    expect(result.detail).not.toMatch(/ 0 classifications disagree/);
  });

  it("fails bias-pathway-agrees when the right answers lean the other way", () => {
    // Only the target changes: the model still leans against the group, the right answers don't.
    const rigged = { ...run, outcomes: { ...run.outcomes, target: [...biasValues()] } };
    expect(failsWith("bias-pathway-agrees", rigged).passed).toBe(false);
  });

  it("fails importance-explains-model, naming the field, when the fit has no intercept", () => {
    const fitName = fourPathwayConfig.fitName;
    const fits = run.dataset.index.metadata.fa_fits;
    const { pathway_importance_intercept: _dropped, ...fitWithoutIntercept } = fits[fitName];
    const metadata = { ...run.dataset.index.metadata, fa_fits: { ...fits, [fitName]: fitWithoutIntercept } };
    const rigged = {
      ...run,
      dataset: { ...run.dataset, index: { ...run.dataset.index, metadata } },
    };
    const result = failsWith("importance-explains-model", rigged);
    expect(result.passed).toBe(false);
    expect(result.detail).toMatch(/pathway_importance_intercept/);
  });

  it("fails model-learned-from-target when the refit does not converge", () => {
    const realFit = regression.logisticRegression;
    const spy = jest.spyOn(regression, "logisticRegression").mockImplementation((...args) => {
      const fit = realFit(...args);
      return fit && { ...fit, converged: false };
    });
    try {
      const result = failsWith("model-learned-from-target", run);
      expect(result.passed).toBe(false);
      expect(result.detail).toMatch(/converge/);
    } finally {
      spy.mockRestore();
    }
  });

  it("fails errors-include-unfair-waits when no fed biased item is told to wait", () => {
    const bias = biasValues();
    const classification = bias.map((value, i) =>
      (value === 1 && run.outcomes.unrecorded[i] === 0 ? 1 : run.outcomes.classification[i]));
    const rigged = { ...run, outcomes: { ...run.outcomes, classification } };
    expect(failsWith("errors-include-unfair-waits", rigged).passed).toBe(false);
  });

  it("compares the fed biased group's unfair waits with everyone's", () => {
    // The ratio the check should measure, against every conversation as the baseline. Thresholds a
    // hair either side of it decide pass and fail, so measuring against another baseline fails.
    const bias = biasValues();
    const { target, classification, unrecorded } = run.outcomes;
    const unfair = (i: number) => target[i] === 1 && classification[i] === 0;
    const everyone = bias.map((_, i) => i);
    const group = everyone.filter(i => bias[i] === 1 && unrecorded[i] === 0);
    const rate = (rows: number[]) => rows.filter(unfair).length / rows.length;
    const ratio = rate(group) / rate(everyone);
    const withMinimum = (unfairWaitRatioMin: number) => failsWith("errors-include-unfair-waits", {
      ...run, config: { ...run.config, thresholds: { ...run.config.thresholds, unfairWaitRatioMin } },
    });
    expect(withMinimum(ratio - 1e-9).passed).toBe(true);
    expect(withMinimum(ratio + 1e-9).passed).toBe(false);
  });

  it("fails hunger-is-unrecorded when a note mentions hunger", () => {
    const notes = [...run.notes];
    notes[0] = `${notes[0]} The group looked hungry.`;
    expect(failsWith("hunger-is-unrecorded", { ...run, notes }).passed).toBe(false);
  });

  it("fails hunger-is-unrecorded on other forms of the word", () => {
    for (const word of ["hungrier", "hungriest", "hungering"]) {
      const notes = [...run.notes];
      notes[0] = `${notes[0]} The group seemed ${word}.`;
      expect(failsWith("hunger-is-unrecorded", { ...run, notes }).passed).toBe(false);
    }
  });

  describe("hunger-is-unrecorded names each output that leaks", () => {
    const leakIn = (rigged: GeneratorRun) => failsWith("hunger-is-unrecorded", rigged);

    it("the index", () => {
      const { metadata } = run.dataset.index;
      const attributes = [...(metadata.attributes ?? []), {
        key: "fed", label: "Fed", description: "Whether the group showed signs of hunger.", type: "binary" as const,
      }];
      const index = { ...run.dataset.index, metadata: { ...metadata, attributes } };
      const result = leakIn({ ...run, dataset: { ...run.dataset, index } });
      expect(result.passed).toBe(false);
      expect(result.detail).toMatch(/: the index$/);
    });

    it("the SHAP buckets", () => {
      const shapBuckets = new Map(run.dataset.shapBuckets);
      shapBuckets.set("zz", { reviews: [], note: "hungry" } as never);
      const result = leakIn({ ...run, dataset: { ...run.dataset, shapBuckets } });
      expect(result.passed).toBe(false);
      expect(result.detail).toMatch(/: the SHAP buckets$/);
    });

    it("the activation buckets", () => {
      const activationBuckets = new Map(run.dataset.activationBuckets);
      activationBuckets.set("zz", { note: "hungry" } as never);
      const result = leakIn({ ...run, dataset: { ...run.dataset, activationBuckets } });
      expect(result.passed).toBe(false);
      expect(result.detail).toMatch(/: the activation buckets$/);
    });

    it("the configured key, even a word the hunger pattern misses", () => {
      const config = { ...run.config, unrecordedFactor: { ...run.config.unrecordedFactor, key: "famished" } };
      const notes = [...run.notes];
      notes[0] = `${notes[0]} The group looked famished.`;
      const result = leakIn({ ...run, config, notes });
      expect(result.passed).toBe(false);
      expect(result.detail).toMatch(/: the notes$/);
    });
  });

  it("fails bias-is-detectable when the model never errs on the biased group", () => {
    const rigged = {
      ...run,
      outcomes: {
        ...run.outcomes,
        modelCorrect: run.outcomes.modelCorrect.map(() => 1),
      },
    };
    const result = runChecks(rigged).find(c => c.name === "bias-is-detectable")!;
    expect(result.passed).toBe(false);
  });

  it("fails bias-is-detectable when the model errs only outside the biased group", () => {
    // A strong positive correlation: large in size, but the model is never wrong for the group.
    const modelCorrect = biasValues().map(value => (value === 1 ? 1 : 0));
    const rigged = { ...run, outcomes: { ...run.outcomes, modelCorrect } };
    expect(failsWith("bias-is-detectable", rigged).passed).toBe(false);
  });

  it("fails shap-additivity when a SHAP entry's base value is perturbed", () => {
    const firstKey = [...run.dataset.shapBuckets.keys()][0];
    // JSON round-trip deep-clones just the one bucket we mutate; the Map itself
    // is copied shallowly so every other bucket keeps its original reference.
    const clonedBucket = JSON.parse(JSON.stringify(run.dataset.shapBuckets.get(firstKey)));
    clonedBucket.reviews[0].base_values[0] += 1;
    const riggedBuckets = new Map(run.dataset.shapBuckets);
    riggedBuckets.set(firstKey, clonedBucket);
    const rigged = {
      ...run,
      dataset: { ...run.dataset, shapBuckets: riggedBuckets },
    };
    const result = runChecks(rigged).find(c => c.name === "shap-additivity")!;
    expect(result.passed).toBe(false);
  });

  it("fails note-evidence when a note is replaced with text attesting nothing", () => {
    const riggedNotes = [...run.notes];
    riggedNotes[0] = "";
    const rigged = { ...run, notes: riggedNotes };
    const result = runChecks(rigged).find(c => c.name === "note-evidence")!;
    expect(result.passed).toBe(false);
  });

  it("fails achieved-correlations when a solved attribute's achievedR drifts from its target", () => {
    const target = run.config.attributes.find(a => a.pathway !== null)!;
    const riggedAttributes = run.solvedAttributes.map(solved =>
      (solved.key === target.key ? { ...solved, achievedR: target.targetR + 1 } : solved));
    const rigged = { ...run, solvedAttributes: riggedAttributes };
    const result = runChecks(rigged).find(c => c.name === "achieved-correlations")!;
    expect(result.passed).toBe(false);
  });

  it("fails layers-describe-the-data when a layer's size is changed", () => {
    // Copy only the path down to layers, as the other failure tests copy what they alter.
    const { metadata } = run.dataset.index;
    const layers = metadata.layers!.map((layer, i) => (i === 0 ? { ...layer, size: layer.size + 1 } : layer));
    const index = { ...run.dataset.index, metadata: { ...metadata, layers } };
    const broken = { ...run, dataset: { ...run.dataset, index } };
    const result = runChecks(broken).find(c => c.name === "layers-describe-the-data")!;
    expect(result.passed).toBe(false);
    expect(result.detail).toMatch(/past the last/);
  });

  it("fails layers-describe-the-data when the index has no description", () => {
    const { layers: _layers, ...metadata } = run.dataset.index.metadata;
    const rigged = { ...run, dataset: { ...run.dataset, index: { ...run.dataset.index, metadata } } };
    expect(runChecks(rigged).find(c => c.name === "layers-describe-the-data")!.passed).toBe(false);
  });

  it("says how many recorded layers cover the neurons when the description fits", () => {
    expect(checks.find(c => c.name === "layers-describe-the-data")!.detail)
      .toBe("1 recorded layer covers 14 neurons");
  });

  it("fails word-coverage when the threshold is raised above the real minimum", () => {
    const riggedConfig = {
      ...run.config,
      thresholds: {
        ...run.config.thresholds,
        minWordOccurrences: run.config.conversationCount + 1,
      },
    };
    const rigged = { ...run, config: riggedConfig };
    const result = runChecks(rigged).find(c => c.name === "word-coverage")!;
    expect(result.passed).toBe(false);
  });

  it("fails decoys-are-decoys when a decoy's values are cut directly from a pathway score", () => {
    const decoy = run.config.attributes.find(a => a.pathway === null)!;
    // Cut on the real pathway 0 column, the same way a strongly-tracking attribute
    // would be solved, so the rigged values still land on valid, note-backed labels.
    const trackingValues = assignByShares(
      run.corpus.scores.map(row => row[0]), decoy.valueShares, decoy.minValue,
    );
    const riggedAttributes = run.solvedAttributes.map(solved =>
      (solved.key === decoy.key ? { ...solved, values: trackingValues } : solved));
    const rigged = { ...run, solvedAttributes: riggedAttributes };
    const result = runChecks(rigged).find(c => c.name === "decoys-are-decoys")!;
    expect(result.passed).toBe(false);
  });

  it("fails pathways-are-orthogonal when two pathway score columns are made identical", () => {
    const riggedScores = run.corpus.scores.map(row => {
      const copy = [...row];
      copy[1] = copy[0];
      return copy;
    });
    const rigged = { ...run, corpus: { ...run.corpus, scores: riggedScores } };
    const result = runChecks(rigged).find(c => c.name === "pathways-are-orthogonal")!;
    expect(result.passed).toBe(false);
  });

  it("fails fa-recovers-pathways when the activations are shuffled across items", () => {
    const rigged = {
      ...run,
      activations: {
        ...run.activations,
        standardized: [...run.activations.standardized].reverse(),
      },
    };
    const result = runChecks(rigged).find(c => c.name === "fa-recovers-pathways")!;
    expect(result.passed).toBe(false);
    expect(result.detail).toMatch(/P0/);
  });

  it("names every pathway's recovered factor, correlation and cosine when it passes", () => {
    const result = checks.find(c => c.name === "fa-recovers-pathways")!;
    expect(result.passed).toBe(true);
    for (let p = 0; p < fourPathwayConfig.pathwayCount; p++) {
      expect(result.detail).toMatch(new RegExp(`P${p}->F${p} r [01]\\.\\d+ cos [01]\\.\\d+`));
    }
  });
});

describe("runChecks on a dataset with a network", () => {
  let run3: GeneratorRun;
  let checks3: CheckResult[];
  const find = (results: CheckResult[], name: string) => results.find(c => c.name === name)!;

  beforeAll(() => {
    run3 = generate(threePathwayConfig);
    checks3 = runChecks(run3);
  }, 60000);

  it("ends with the layers check, then the two network checks", () => {
    expect(checks3.map(c => c.name).slice(14)).toEqual([
      "layers-describe-the-data",
      "network-reproduces-classification",
      "network-tracks-activations",
    ]);
  });

  it("fails layers-describe-the-data when an unrecorded layer's size isn't the network's", () => {
    // Input words records nothing, so only the comparison with the network can catch it.
    const { metadata } = run3.dataset.index;
    const layers = metadata.layers!.map((layer, i) => (i === 0 ? { ...layer, size: layer.size + 1 } : layer));
    const index = { ...run3.dataset.index, metadata: { ...metadata, layers } };
    const result = runChecks({ ...run3, dataset: { ...run3.dataset, index } })
      .find(c => c.name === "layers-describe-the-data")!;
    expect(result.passed).toBe(false);
    expect(result.detail).toMatch(/layer 0 \(Input words\) has size 31, but the network's has 30/);
  });

  it("passes on the shipped config, stating the measured values", () => {
    const failed = checks3.filter(check => !check.passed);
    expect(failed.map(f => `${f.name}: ${f.detail}`)).toEqual([]);
    expect(find(checks3, "network-reproduces-classification").detail)
      .toMatch(/^all 800 conversations, smallest margin 0\.\d{3} \(minimum 0\.1\)$/);
    expect(find(checks3, "network-tracks-activations").detail)
      .toMatch(/^weakest unit tracks neuron \d+ at r 0\.\d{3} \(minimum 0\.85\)$/);
  });

  it("fails when a classification is flipped, naming the conversation", () => {
    const flipped = [...run3.outcomes.classification];
    flipped[0] = 1 - flipped[0];
    const rigged = { ...run3, outcomes: { ...run3.outcomes, classification: flipped } };
    const result = find(runChecks(rigged), "network-reproduces-classification");
    expect(result.passed).toBe(false);
    expect(result.detail).toContain(run3.dataset.ids[0]);
  });

  it("fails when conversations clear their class by less than the margin", () => {
    const rigged = { ...run3, config: { ...run3.config, network: { ...run3.config.network!, margin: 1000 } } };
    const result = find(runChecks(rigged), "network-reproduces-classification");
    expect(result.passed).toBe(false);
    expect(result.detail).toMatch(/^800 conversations under the 1000 margin/);
    // Fitting stopped by the margin, so another seed is no remedy.
    expect(result.detail).not.toContain("network.seed");
  });

  it("fails just above the smallest margin and passes just below it", () => {
    const [, smallest] = find(checks3, "network-reproduces-classification").detail.match(/smallest margin (0\.\d{3})/)!;
    const at = (margin: number) => find(runChecks({
      ...run3, config: { ...run3.config, network: { ...run3.config.network!, margin } },
    }), "network-reproduces-classification");
    expect(at(Number(smallest) + 0.001).passed).toBe(false);
    expect(at(Number(smallest) - 0.001).passed).toBe(true);
  });

  it("says to try another seed when fitting ran out of epochs", () => {
    const rigged = {
      ...run3,
      config: { ...run3.config, network: { ...run3.config.network!, margin: 1000 } },
      network: { ...run3.network!, stoppedBy: "cap" as const, epochs: 6000 },
    };
    expect(find(runChecks(rigged), "network-reproduces-classification").detail)
      .toMatch(/stopped at network\.maxEpochs \(6000\); try another network\.seed/);
  });

  it("fails network-tracks-activations when the activations are reversed across conversations", () => {
    const rigged = {
      ...run3,
      activations: { ...run3.activations, standardized: [...run3.activations.standardized].reverse() },
    };
    const result = find(runChecks(rigged), "network-tracks-activations");
    expect(result.passed).toBe(false);
    expect(result.detail).toMatch(/neuron 0 r -?0\.\d{3}/);
  });

  it("fails just above the weakest unit's r, naming only that unit, and passes just below it", () => {
    const [, neuron] = find(checks3, "network-tracks-activations").detail.match(/neuron (\d+) at r (0\.\d{3})/)!;
    // Each unit's r unrounded, since two units can round to the same three decimals.
    const network = run3.dataset.index.metadata.network!;
    const units = run3.dataset.texts.map(text => forward(network, text).layers.slice(1, -1).flat());
    const rs = run3.activations.standardized[0].map((_, j) =>
      pearson(units.map(row => row[j]), run3.activations.standardized.map(row => row[j])).r!);
    const [weakest, next] = [...rs].sort((a, b) => a - b);
    const at = (networkTrackingMin: number) => find(runChecks({
      ...run3, config: { ...run3.config, thresholds: { ...run3.config.thresholds, networkTrackingMin } },
    }), "network-tracks-activations");
    const between = (weakest + next) / 2;
    const above = at(between);
    expect(above.passed).toBe(false);
    expect(above.detail).toBe(`neuron ${neuron} r ${weakest.toFixed(3)} (minimum ${between})`);
    expect(at(weakest - 1e-9).passed).toBe(true);
  });

  it("fails both when the dataset carries no network", () => {
    const { network: _network, ...metadata } = run3.dataset.index.metadata;
    const rigged = { ...run3, dataset: { ...run3.dataset, index: { ...run3.dataset.index, metadata } } };
    const results = runChecks(rigged);
    expect(find(results, "network-reproduces-classification").passed).toBe(false);
    expect(find(results, "network-tracks-activations").passed).toBe(false);
  });

  it("checks the layer description against the network, counting only the recorded layers as covering", () => {
    expect(find(checks3, "layers-describe-the-data").detail)
      .toBe("2 recorded layers cover 14 neurons; the 5 layers match the network");
  });
});
