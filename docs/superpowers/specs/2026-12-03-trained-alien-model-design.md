# Trained alien model: pathways from a real model's neurons

Story: [NPW-78](https://concord-consortium.atlassian.net/browse/NPW-78). Background:
[docs/alien-dataset-realism.md](../../alien-dataset-realism.md) and the NPW-17 rebuild,
[2026-12-01-alien-dataset-rebuild-design.md](2026-12-01-alien-dataset-rebuild-design.md).

## Intent

In the alien datasets, the pathways and the model's predictions are constructed. NPW-17 made them
consistent with training, but no model was trained and the pathways come from no model's neurons.
This story trains a real model on the conversations' words and the right answers. It takes the
pathways from that model's neurons, the way NNMaker takes them from a real model. That answers
"no training could have produced this model" with a model that was produced.

The approach the activity teaches is that someone else built a model and we try to understand it
with pathways. So the model must be built without the pathways. Pathways are found afterward, by
looking at its neurons.

This is experimental. The trained dataset lives beside the constructed one and does not replace it.
The project leaders will compare the two in the lab. The activity keeps using the constructed
dataset until someone decides otherwise.

## Goals

- A second generator writes a second three-pathway dataset, `alien-data-3-trained`, from a trained
  model. Its world (conversations, attributes, right answers, hunger) is built the same way as the
  constructed dataset's.
- The model is trained on the conversations' words, against the right answers. No weight is set by
  hand, and rerunning the generator gives the same model.
- Factor analysis with three pathways on the model's 14 neurons gives back each authored pathway as
  its own factor. Its per-conversation scores correlate with the authored scores at or above an
  agreed threshold (see Checks).
- NPW-17's criteria hold with the trained model's predictions:
  - errors concentrate in stressed groups;
  - the bias pathway's correlations with the right answer and with the prediction point the same
    way;
  - the pathways account for the predictions;
  - students can find the bias by correlating attributes with the pathways.
- The dataset records its network in a form the app can run. The network is the trained model
  itself: 30 word inputs → 14 neurons → 2 outputs.
- The lab lists the new dataset, so the explorer and heatmap can show it.
- The trained generator isn't run on every build. Its output is published to S3 and read from
  there, the way the Yelp data is, rather than committed to the repo.
- A doc explains the architecture, why it lets factor analysis recover pathways, and which neurons
  go into the factor analysis.

## Non-goals

- **Drawing the new network.** The lab and the activity views can't draw a 30 → 14 → 2 network
  yet. A separate view story adds a way for the lab to show each dataset's network.
- **Changing the activity's dataset.** The activity views keep reading `alien-data-3`.
- **A four-pathway trained dataset.**
- **Reaching 90% explained variance.** See the next section.
- **Changes to the constructed generator's output.** Its datasets must come out byte-identical.

## Anti-goals

- **The model must not read pathway scores.** Training a classifier on the pathway scores, or on
  factor scores, would build the model out of pathways. Then finding pathways in it would prove
  nothing. Pathway scores are used only to build the world (the right answers, hunger, the
  attributes) and to check the result.
- **Importance must not be tuned to match the model.** Importance is a summary of the model. It's
  expected to get some conversations wrong, and teaching that it's always right would teach a
  misconception.
- **Hunger stays unrecorded.** As in NPW-17, it must not appear anywhere a student can see.
- **The constructed dataset must not change.** The activity depends on it.

## What students and project leaders would see differently

The trained dataset differs from the constructed one in these ways. The numbers are the build's,
with the spike's in parentheses where they differ:

| | Constructed | Trained |
|---|---|---|
| Model accuracy | 0.81 | 0.82 (spike 0.83) |
| Errors, stressed vs other groups | 0.37 vs 0.11 | 0.32 vs 0.12 (spike 0.32 vs 0.11) |
| Variance the three pathways explain | 0.90 (set by hand) | 0.26 |
| Conversations where importance and the model disagree | 1 of 800 | 56 of 800 (spike 55–90, depending on the seed) |
| Word contributions | each word on one pathway, the same in every message | every word on every pathway, varying by message |

**Low explained variance.** The three pathways explain about a quarter of the neurons' variation,
not the 90% the constructed data was given. This is mostly the conversations, not the model.
Factor analysis on the 30 word inputs themselves finds that the three pathways explain only 21% of
them. Most of the difference between conversations is chance: which of 30 words a 12–40-word
conversation happened to draw. NNMaker's rule, add pathways until 90%, would never stop here.
Factor analysis on the trained neurons levels off at about 0.30, whatever the number of pathways.
Beyond three, the extra pathways each follow two or three random words and break the authored ones
apart. So the trained dataset uses three pathways and reports the explained variance as it is
measured. The lab explorer shows it.

**Importance disagrees more often.** Importance is a logistic fit of the model's probabilities on
three pathway scores, and the model reads 14 neurons that carry more than three pathways. So
importance is a good summary that's wrong for about 1 conversation in 15 (56 of 800 in the build).
That's the honest relation between a model and its pathways.

## Approaches

### What model to train

1. **Classifier only: words → 14 tanh neurons → right answer, trained end to end.** Rejected.
   With a weak L2 penalty (a cost on large weights, which keeps a model from fitting each example
   too closely), it memorizes each training conversation's right answer and reaches 99–100%
   accuracy. The words can't tell it which conversations are hungry, since hunger is drawn at
   random, but each conversation's mix of words is unique enough to fit its answer one by one,
   with hunger's effect and the noise included. Then the bias disappears, because the model makes
   no mistakes, and the fit wouldn't carry over to new conversations. With L2 chosen on held-out
   data, accuracy is 93%.
   The neurons then carry only P0 and the bias pathway P2, because only they help predict the
   right answer, so P1 is lost. Adding the attributes as extra outputs didn't bring P1 back.
2. **Autoencoder encoder plus a logistic classifier (chosen).** The encoder learns to reproduce
   the conversation's word shares through 14 neurons. That makes the neurons carry the main
   patterns in which words go together, and those are the pathways. A logistic regression on the
   14 neurons then learns the right answers. Its accuracy and bias match the constructed (rebuilt)
   model, and all three pathways come back.
3. **A classifier on pathway scores or factor scores.** It gives near-perfect agreement with
   importance. Rejected as cheating (see Anti-goals).

The model as a whole is trained on the words against the right answers, in two stages. The
encoder never sees the right answers, and the classifier sees only the neurons. The architecture
doc says this plainly.

### How the second generator lives beside the first

1. **A separate generator that reuses the shared modules (chosen).** It has its own entry point,
   pipeline, npm script and output folder. It reuses the conversation, attribute, outcome, notes,
   factor-analysis and dataset-writing code. The constructed generator is left alone, and either
   generator can be removed by deleting its folder and its registry entry.
2. **One generator with a switch in its config.** Rejected. Every stage would branch on the
   switch, and a mistake would change the activity's dataset.

## Design

### The world

The trained generator builds its world exactly as the three-pathway config does, with one change:
**pathway scores are the average weight per word, not the sum.** A conversation's raw score on a
pathway is its summed word weights divided by its word count, then standardized across the
corpus. The model reads word shares (see below), so conversation length can't reach the neurons.
With summed scores, the authored pathways partly measure length, and nothing in the neurons can
match that. The averaged scores correlate 0.95 with the summed ones. The attributes, the right
answer and hunger are then solved from the averaged scores with the existing code. In the spike
the attributes reached their targets (0.65, 0.35, 0.65) and the error pattern held.

The shared conversation code gets an option for how raw scores are turned into pathway scores,
defaulting to today's sum, so the constructed generator is unchanged. The trained generator has its
own config, a copy of the three-pathway config with its own `fitName` and `outputDir` and the
settings below. It keeps the constructed config's seed, so both datasets have the same
conversations and ids, which makes them easy to compare side by side (my call). The four-pathway
config is not copied.

### The model

- **Input:** the 30 vocabulary words, each as its share of the conversation (count ÷ the
  conversation's word count), standardized across the corpus.
- **Encoder:** 14 tanh neurons. Fourteen is the number of neurons the activity's designs show.
- **Encoder training:** an autoencoder. A linear decoder (14 → 30) used only in training
  reconstructs the standardized input, with mean squared error. The spike's settings:
  - Adam, learning rate 0.01, 1500 full-batch epochs, L2 0.001 on weights;
  - dropout 0.5 on the 14 neurons during training only (see below);
  - weights drawn from the generator's seeded random generator.

  The spike was TypeScript, using the generator's `createRng`. It isn't in the repo, so here are
  the details its numbers depend on:
  - inputs standardized with the population standard deviation (divide by n);
  - encoder and decoder weights drawn normal, scaled by 1/√(fan-in), with encoder weights drawn
    first, then decoder weights; biases start at zero; encoder and decoder both have biases;
  - loss: half the squared error summed over the 30 outputs, averaged over conversations;
  - L2 (0.001 × weight) added to every weight's gradient, encoder and decoder, not to biases;
  - Adam with β₁ 0.9, β₂ 0.999, ε 1e-8, bias-corrected, one full-batch step per epoch;
  - dropout applied to the tanh outputs before the decoder, "inverted" (kept neurons multiplied by
    2), with one mask per conversation per epoch drawn from the same generator after the weights.

  A port that draws random numbers in a different order gets different seeds. The seed numbers
  above won't carry over, and the builder searches seeds anyway. The spike also solved the
  attributes and outcomes with its own seeds rather than the pipeline's, so the exact numbers will
  move a little.
- **Classifier:** a logistic regression of the right answer on the 14 neurons, with the standard L2
  penalty (`STANDARD_L2_C`, the same penalty the constructed model uses). Its predictions are
  `classification`, and its probabilities are `classification_probability`.

**Dropout.** During training only, each neuron is switched off at random half the time, and the
others are scaled up to make up for it. A neuron that alone carries some piece of information would
lose it half the time, so training spreads the most useful information, the pathways, across
several neurons. Neurons that carry the same pathway rise and fall together, and that is what
factor analysis measures. In the spike, dropout raised the variance the three pathways explain from
0.16 to 0.26. Accuracy, the bias pattern and recovery were essentially unchanged. After training,
every neuron is always on and nothing is random. The masks come from the seeded generator, so
training reproduces.

**Seed.** The encoder seed is fixed in the config. Some seeds let two pathways mix into one factor.
In the spike, with dropout, 2 of 20 seeds recovered every pathway at 0.94 or better: seed 2
(0.97 / 0.97 / 0.98) and seed 9 (0.96 / 0.97 / 0.95). Most of the others mixed P0 and P1 into two
factors that each match about 0.7–0.9. The pathways are still in those seeds' neurons, since
letting any rotation of the three factors match recovers each at 0.96–0.98. The build tried seeds 1
to 20: seeds 2 and 9 pass every check, and seed 2, with the higher lowest recovery (0.967 / 0.969 /
0.977), is used. The recovery check catches a seed that stops working after a code change. Retuning
means trying seeds again, and the config comment says so.

### Pathways

Factor analysis with three factors runs on the 14 encoder neurons, standardized, using the existing
`fitFactorAnalysis`. All 14 neurons go in, with no weighting. They're one layer, each computed
straight from the words, so none is a function of the others. That independence is what factor
analysis assumes (see
[factor-analysis-dependent-neurons.md](../../factor-analysis-dependent-neurons.md)). The decoder
and the classifier's output are not neurons in this sense and stay out.

No rotation is applied. Varimax, the standard rotation toward "simple structure" (each neuron
loading on as few factors as possible), was tried on the same 20 seeds and made recovery worse: no
seed passed 0.94, and seed 2 fell to 0.88 / 0.90 / 0.86. With dropout spreading each pathway across
several neurons, the neurons don't each lean on one pathway, so simple structure doesn't point at
the authored pathways. It's left out because it did worse, not to match the real pipeline.

The fitted factors are put in the authored order, and each one's sign is set so its scores
correlate positively with the authored pathway it matches. Factor analysis gives no meaningful
order or sign. Aligning them only labels the factors, so the attribute definitions' `pathway`
indices and the notes keep their meaning. The loadings' rows and signs are permuted to match. The
emitted `pathway_scores` are these factor scores standardized: each pathway's scores are divided by
their sample standard deviation (0.81, 0.80 and 0.74 in the build), so they have mean 0 and standard
deviation 1, as the constructed scores do. Importance is fitted on the emitted scores, as the
constructed generator does. It is per standard deviation, with its intercept for centered scores,
and the lab explorer predicts from intercept + Σ score × importance with no scaling, so that sum is
the fit's prediction only on standardized scores; on the unstandardized factor scores it disagreed
with the fit on 10 of 800 conversations. `buildDataset` refuses scores that aren't standardized.
The heatmap rebuilds neurons as score × loading, and `reconstruction_r2` does the same, so each
pathway's loadings are multiplied by the same standard deviation, which keeps that product factor
analysis's own. The explained variance stays factor analysis's (0.256). Decided in review: the
earlier call emitted the factor scores unstandardized, as NNMaker emits them, to keep the heatmap
right, which the scaled loadings now do.

### What the dataset records

The trained dataset has the same files and fields as the constructed one. Where each field comes
from:

| Field | Constructed dataset | Trained dataset |
|---|---|---|
| `pathway_scores` | authored scores (summed weights) | factor scores on the 14 neurons, aligned and standardized |
| `classification`, `classification_probability` | logistic fit on authored scores | logistic fit on the 14 neurons |
| `target`, `attributes`, notes | solved from authored summed scores | solved from authored averaged scores |
| activations files | constructed from the pathways plus noise | the 14 encoder neurons' outputs |
| `loadings`, `noise_variance` | set by hand | from the factor analysis, the loadings times each score's standard deviation |
| `scaler_mean`, `scaler_scale` | set by hand | the neurons' means and standard deviations |
| `explained_variance_per_pathway`, `_total` | summed squared loadings ÷ 14 | the factor analysis's (its loadings' summed squares ÷ 14), measured |
| `reconstruction_r2`, `pathway_variance_fractions` | existing formulas | existing formulas on the new values |
| `pathway_importance`, `_intercept` | logistic fit of the probabilities on the scores | the same fit on the trained scores |
| `pathway_score_min`, `_max`, `word_score_max` | existing formulas | existing formulas |
| shap buckets | linear word weights | permutation SHAP (below) |
| `metadata.network` | the fitted 10 → 8 → 6 → 2 network | the trained model, 30 → 14 → 2 |

**Word contributions.** The trained pathway scores aren't linear in the words, so a word's
contribution has to be measured. Use permutation SHAP over the conversation's tokens:
- the value of a set of tokens is the pathway score of a conversation made of only those tokens,
  run through the encoder and the factor-score formula;
- the empty set (all shares zero, before standardizing) gives `base_values`;
- each token's score is its average marginal contribution over a fixed number of seeded random
  orderings;
- copies of a word in a conversation then share the average of their scores. The value depends
  only on word counts, so exact Shapley values would give the copies one score; averaging removes
  sampling noise between them and keeps the sum.

Each ordering's contributions add up exactly to the full score minus the base, so `shap-additivity`
holds by construction. `[CLS]` and `[SEP]` score zero, as now. Every word now scores on every
pathway, and its score varies by message. The Word Contributions view doesn't rely on the old
pattern (its spec says so).

**The network.** `metadata.network` holds the trained model in the app's existing `Network` format,
plus one new field:

- `input: "counts" | "shares"`, optional, defaulting to `"counts"`. With `"shares"`, `forward`
  divides each word count by the message's word count before the first layer.
- Layer 1, tanh, 14 × 30: the encoder. The input standardization is folded in. For weight `w` from
  input `i` with mean `μᵢ` and standard deviation `σᵢ`, the weight becomes `w / σᵢ`, and the unit's
  bias drops by `Σ w μᵢ / σᵢ`. That is exact.
- Layer 2, linear, 2 × 14: the classifier, as two logits for wait and approach. With classifier
  weights `β` and intercept `b`, the wait unit's weights and bias are `-β/2` and `-b/2`, and
  approach's are `β/2` and `b/2`. Their difference is the classifier's log-odds, so
  `predictedClass` agrees with `classification`.

Whatever divides by the word count must count words the way `wordCounts` does, so the app and the
generator agree.

### Running and serving it

- A new npm script, `generate:alien-trained`, runs the trained generator. `build`,
  `prestart` and `build:deploy` don't run it.
- It writes its output to `data/alien-data-3-trained/`, which git ignores. With
  `--upload <version>`, for example `--upload v1`, it then uploads the folder to S3 at
  `models-resources/neural-pathways/data/alien-3-trained/<version>/` with the AWS CLI, only when
  every check passes. It checks that the version is well formed and not yet on S3 before the run as
  well, so a bad version fails in seconds, and it rejects any other argument. The output isn't
  committed: it is 481 files (4.4 MB), and each regeneration would add another copy to the repo's
  history.
- A version is never replaced: the upload refuses one that already exists, since deployed releases
  and branch builds keep reading the version they were built with. A regenerated dataset goes to the
  next version, and the app's URL moves with the change that needed it. `v1` is the first upload.
- The lab's registry gets a dataset "Alien Conversations (trained model)" built with
  `createAlienDataset`, whose `baseUrl` is the S3 URL of the current version. Like the Yelp data, it
  needs a network connection in development.
- The generator prints a summary like the constructed one's, including the measured explained
  variance and the recovery numbers, and exits nonzero when a check fails. It writes the dataset
  either way so it can be inspected, as now.

### Checks

The trained generator runs these checks and fails when one fails.

| Check | For the trained dataset |
|---|---|
| `shap-additivity` | unchanged, on the permutation SHAP values |
| `note-evidence`, `word-coverage`, `hunger-is-unrecorded`, `decoys-are-decoys` | unchanged |
| `achieved-correlations` | unchanged, against the authored averaged scores. The summary's attributes block shows each attribute's correlation with its authored and its trained pathway, and `attributes-follow-trained-pathways` checks the trained ones. |
| `target-follows-bias`, `bias-is-detectable`, `errors-include-unfair-waits` | unchanged, on the trained model's predictions |
| `bias-pathway-agrees` | on the trained bias pathway's scores |
| `model-learned-from-target` | becomes: refitting the classifier on the emitted neurons gives every classification back |
| `importance-explains-model` | becomes a floor: at least a set share of classifications agree with the app's prediction from importance (spike: 89–93%, with 55–90 of 800 disagreeing). The floor is 0.91, against 93.0% (56 disagree) in the build. The probability-gap limit is dropped. |
| `pathways-are-orthogonal` | on the authored averaged scores, which build the world. Factor-analysis scores are uncorrelated by construction (r about 1e-14 in the build), so on the trained scores the check couldn't fail. |
| `fa-recovers-pathways` | each authored pathway (averaged scores) matches a different factor, in the authored order after alignment, with score r at or above the agreed threshold. No loading check, because the authored dataset has no loadings for these neurons. |
| new: `attributes-follow-trained-pathways` | each attribute with a pathway correlates with its trained pathway in the same direction, and `resource_stressed` at no less than 0.55 in magnitude, so students can still find the bias |
| new: `network-is-the-model` | running `forward` on the emitted network over every conversation gives every `classification`, and its first layer gives the activations |
| new: `app-reads-the-files` | the same comparison on the files as written, read back from disk: every conversation's `classification`, probability and activations, and the app's alien dataset loader accepts the index. It runs before any upload. |
| network fitting checks | don't apply; there's no fitted network |

**Recovery threshold.** The ticket asks for an agreed threshold: 0.94, the constructed data's bar.
Two of the 20 seeds tried clear it on every pathway.

### Tests

- **The generator still runs.** Jest tests run the trained pipeline on a tiny config (60
  conversations, 40 epochs, 2 SHAP orderings). They check that it draws the constructed generator's
  conversations, is deterministic, and emits the trained scores, a 30 → 14 → 2 network and the raw
  neurons as activations, and that `shap-additivity`, `network-is-the-model`,
  `model-learned-from-target` and `hunger-is-unrecorded` pass. They don't check recovery, which a
  tiny run can't meet.
- **The parts.** Unit tests cover the encoder (its gradient against finite differences, and that it
  changes with the seed and the dropout), `alignFactors` and `toNetwork`, the word contributions
  (additivity, exact Shapley values for three tokens, and per-id orderings), the trained config's
  validation, and each new check failing on data rigged to break it. The three shared checks that
  take scores are tested for which set they read.
- **The shared modules.** `buildDataset` with another model's scores and SHAP items, including the
  importance fit on the given scores; `outcomesFromModel`; and `validateConfig` under `data/`.
- **Type checks.** `build` runs `tsc` on the generators, since no test imports the trained
  generator's entry point and the build doesn't run it.
- **The published data works with the app.** No Jest test can read the files in S3, so the
  generator's `app-reads-the-files` check runs the app's own code on them before they are uploaded.
  Jest tests check that it fails on each kind of mismatch. A committed fixture,
  `src/core/network/__fixtures__/alien3-trained-v1.json`, keeps the published network and ten of
  its conversations, including the four closest to a probability of 0.5, and a Jest test checks that
  `forward` still gives their published classification, probability and activations. Another checks
  that `baseUrl` names the fixture's version. So an app change made later, to the network format or
  input handling, that the published data doesn't follow fails in CI rather than in the lab. Decided
  in review: the earlier wording accepted that such a change would show up only on regenerating,
  assuming a test would have to read S3.
- **The upload is tested without S3.** Jest tests run it with a fake command runner: it copies the
  folder as JSON, refuses a version that exists, stops when it can't check, reports a failed copy,
  and rejects malformed versions and unknown arguments.
- `forward` gets unit tests for `input: "shares"`.
- The constructed generator's existing tests must pass unchanged. The pathway score option is
  tested for both settings.

No test regenerates the full dataset or compares it against the published files. Floating-point
results can differ across Node versions, so such a comparison would fail for no real reason.

### Docs

- **New: `docs/alien-trained-model.md`.** The architecture and why. Cover:
  - the two-stage training;
  - why an autoencoder (the classifier-only results);
  - why word shares and averaged scores;
  - dropout;
  - why all 14 neurons go into the factor analysis, unweighted;
  - the measured explained variance and why it's low;
  - importance disagreeing more;
  - how to regenerate and publish a new version.
- **docs/alien-dataset-realism.md:** say that a trained version exists beside the constructed one,
  and what it does and doesn't show.
- **docs/alien-activations.md:** a short note that the trained dataset's activations are real
  neurons, pointing to the new doc.
- **The comment in `src/lab/explorer/utils/pathway-prediction.ts`:** it says the sum is "nearly the
  model's log-odds". Reword it to hold for both alien datasets. For the trained one, the sum is a
  summary that disagrees with the model on some conversations.
- **docs/testing-alien-generator.md:** add how to run the trained generator.
- **README.md, doc/datasets.md and docs/testing-alien-explorer.md:** list the trained dataset.
- **docs/glossary.md:** add the trained model and word shares, and limit "the model", "fitted
  network" and "authored activations" to the constructed datasets.

## Glossary

| Term | Meaning here | Identifiers |
|---|---|---|
| constructed dataset | the existing three-pathway alien dataset, built from authored pathways | `alien3`, folder `alien-data-3`, fit `alien-fa-3` |
| trained dataset | this story's dataset | `alien3-trained`, folder `alien-data-3-trained`, fit `alien-fa-3-trained` |
| authored pathway scores | the scores built from the vocabulary's weights; for the trained world, the per-word average | `corpus.scores` |
| neurons | the encoder's 14 tanh outputs | activations files, `Activations.raw` |
| trained pathways | the three factors from factor analysis on the neurons, aligned | emitted `pathway_scores` |
| model | the encoder plus the classifier | `metadata.network` |
| word shares | each word's count ÷ the message's word count | `input: "shares"` |
| importance | the logistic fit of the model's probabilities on the trained pathway scores | `pathway_importance`, `pathway_importance_intercept` |

## Decided

Decided by you:

- The trained model's pathways stand in for the authored ones. Changing P1's importance is fine.
- The classifier must not read pathway scores. Importance may disagree with the model more often.
- Fixed seed, plus a check that fails if pathways mix.
- The world is built from the authored averaged scores. The attribute checks also run against
  the trained pathways.
- No four-pathway trained dataset.
- A separate generator beside the constructed one. A separate story for drawing networks in the
  lab.
- The trained generator isn't run in the build. Its output is published to S3 under a version that
  is never replaced, not committed, and there's no CI regeneration. Decided after the first build,
  which committed it: the data was too large for the repo.
- The tests and the `app-reads-the-files` check above.
- Dropout.
- Recovery threshold 0.94, up to 20 seeds, and the builder comes back if none passes.
- Varimax was to be used if it helped. It didn't, so factors aren't rotated.

My calls (correct any):

- 14 neurons, autoencoder settings and L2 penalty as in the spike.
- Factors aligned to the authored order and sign, and emitted unstandardized.
- The same conversations as the constructed dataset.
- Permutation SHAP for word contributions.
- `input: "shares"` on `Network`, and the classifier written as two logits of `±` half the log-odds.
- Output at `data/alien-data-3-trained/` before upload, and the lab label "Alien Conversations
  (trained model)".
- The `resource_stressed` floor of 0.55 in the new attribute check.

## Left to the builder

- The pipeline's module layout, and how much of the constructed pipeline's types it shares.
- The number of SHAP orderings, chosen so word scores are stable to about 0.01 between two seeds.
  No practical count kept every score within 0.01, so the build uses 1024: the median difference
  between two seeds is 0.006 against a median score of 0.109, and signs rarely change.
- The importance-agreement floor, set from the build with some margin: 0.91, against 93.0% measured.
- The encoder seed, from a few tried: seed 2, from seeds 1 to 20.
- Whether anything needs speeding up. Training took about 8 seconds a seed in the spike; the SHAP
  step is new. It only runs by hand, so a run of a few minutes is fine.

## Follow-ups

- **View story:** the lab draws each dataset's network from its `metadata.network`, including a
  30 → 14 → 2 network with word inputs.
- Whether anything can raise the explained variance in a world of 30 invented words, for example
  longer conversations. Longer conversations raised the word inputs' explained variance to 54%,
  though the neurons only reached 0.32.
