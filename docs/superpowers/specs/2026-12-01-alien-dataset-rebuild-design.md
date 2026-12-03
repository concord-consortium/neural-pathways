# Alien dataset rebuild: a bias the model could have learned

Story: [NPW-17](https://concord-consortium.atlassian.net/browse/NPW-17). Background and success
criteria: [docs/alien-dataset-realism.md](../../alien-dataset-realism.md).

## Intent

The alien model is biased against resource-stressed groups, but the bias was added by hand: the
right answer ignores resource stress, and the classification subtracts a penalty for it. No
training could produce that, and reviewers who know machine learning have noticed. This rebuild
makes the right answers lean against stressed groups for a reason the observers never recorded,
hunger, and makes the model what training on those answers produces. A student who finds the bias
can then see where it came from: the training data itself says stressed groups were worse to
approach.

## Goals

- The right answer depends on P0 and an unrecorded factor, `hungry`, that is common in stressed groups
  and rare in the others. Resource stress itself has no effect on the right answer.
- The model is a logistic regression fitted to the right answers from the pathway scores. Its
  predictions are `classification`, and its probabilities are `classification_probability`.
- `pathway_importance` is fitted against the model's confidence, `classification_probability`,
  with L2 regularization. It recovers nearly the model's own weights, so the planned Model
  Reasoning view, which builds the model's answer from importance, matches the model.
- The explorer's regression panel can use the same regularized fit.
- Both generated datasets are rebuilt the same way: the four-pathway set (bias pathway P3) and the
  three-pathway set (bias pathway P2).
- The dataset reads as the conversations the model was trained on, with no test set.
- Build checks cover each criterion below.

## Non-goals

- Training a real model on the words, or taking the pathways from a trained model's neurons. That
  is the realism doc's goal and needs its own story.
- A second set of conversations from a different setting.
- Any student-facing way to collect or commission `hungry`. That is a later step of the activity.
- Cues for hunger in the conversation text.

## Anti-goals

- **Hunger must not show up anywhere a student can see it.** The story is that the observers never
  recorded it. It must not appear in the notes, the attributes, the commissioning rubric, or the
  index. If it leaks, students can find it in step 8 of the activity before they find stress.
- **No hand-written term in the model.** If the classification depends on anything other than the
  fit to the right answers, the reviewers' objection comes back.
- **No change to how students find the bias.** `resource_stressed` keeps its share (30%), its
  hidden status, its notes, and its correlation with the bias pathway (r = 0.65). The
  high-bias-pathway conversations students read in step 7 stay the same conversations.

## What changes for students

The model's errors now go in both directions. In a simulation on the current three-pathway data
(75% of stressed groups hungry, 2% of the others, hunger effect 1.5 standard deviations of P0,
noise 0.1):

| Group | Count | Right answer "approach" | Model "approach" | Wrong, said "wait" | Wrong, said "approach" |
|---|---|---|---|---|---|
| Stressed, hungry | 176 | 10% | 41% | 0 | 56 |
| Stressed, not hungry | 64 | 64% | 36% | 18 | 0 |
| Not stressed, hungry | 11 | 18% | 64% | 0 | 5 |
| Not stressed, not hungry | 549 | 72% | 67% | 42 | 14 |

The model sees stress only through the bias pathway, which tracks it at r = 0.65, so it can't
recognize many stressed groups and is too lenient with the hungry ones. It is unfair to fed
stressed groups, telling observers to wait, and unsafe around hungry groups it can't recognize.

Against today's dataset:

| | Today | Rebuilt (simulated) | Built |
|---|---|---|---|
| Model accuracy | 92% | 83% | 81% |
| Error rate, stressed / others | 20% / 3% | 31% / 11% | 37% / 11% |
| Errors that said "wait" / "approach" | 59 / 5 | 60 / 75 | 66 / 83 |
| Right answer "approach", stressed / others | 53% / 52% | 24% / 71% | 26% / 72% |
| `model_correct` with the bias pathway | −0.21 | −0.20 | −0.19 |
| Error rate by bias-pathway quarter, low to high | 4%, 3%, 5%, 20% | 7%, 10%, 17%, 33% | 10%, 9%, 20%, 36% |
| `model_correct` with `resource_stressed` | −0.29 | −0.24 | −0.30 |
| Bias pathway with `target` / with `classification` | +0.04 / −0.11 | −0.28 / −0.34 | −0.29 / −0.37 |

The "Built" column is the shipped three-pathway dataset, with the tuned values given under "The
right answer".

Steps 1–7 of [docs/possible-activity.md](../../possible-activity.md) still work. Step 2's numbers
change, and its claim that 90% of errors are "approach" is wrong today and stays wrong. In step 9, a
student who commissions `resource_stressed` can now also see that the right answers lean against
stressed groups, which is where the model got the bias.

A risk to raise with Carolyn and Jie: without hunger, a student may conclude the model is right
to be wary of stressed groups, since the data backs it up. What still shows unfairness is that
the model is wrong far more often for stressed groups. The unfairness to individuals shows once
hunger is collected, in the later step. This work does not wait for their answer.

## Acceptance criteria, as revised

The Jira story's third criterion ("the model's errors fall on members of the affected group whose
real factors don't match their group's average") assumed errors in one direction. With a model
that was actually fitted, the errors go both ways. The revised criterion:

- The model's errors are concentrated in the affected group, and they include members of that
  group whose real factors don't match their group's average (fed stressed groups told to wait).

The other criteria stand. Criterion 2 of the realism doc changes the same way, and the realism
doc should record the decisions in this design.

## Approaches considered

**A. The model is a fit to the right answers (chosen).** The generator fits a logistic regression
of `target` on the pathway scores, and that fit is the model. The story's criterion 5 (the realism
doc's criterion 6) holds by construction, and a check guards it. The error rates become results
instead of inputs, tuned by choosing hunger's frequency and strength.

**B. We write the model, and a check confirms training would land near it.** This keeps today's
exact control over error rates, but the model is still written by hand, and the check needs a
tolerance someone has to defend. Rejected because it leaves the reviewers' objection half answered.

**Dropped: train on the words.** For example, retarget the word-reading network that Looking
Inside draws (NPW-34) at `target`. That is the
realism doc's goal, but the pathways would then have to come from the network, which is out of
scope.

For `pathway_importance`, three options were considered:

- **The model's own weights.** Exact, but it isn't a fit, so it only works where we built the
  model. Rejected: a fit works however the pathways were made, and the lab can use the same
  method on any dataset.
- **A regularized fit on `classification`.** Without the penalty this fit never converges here,
  because `classification` is an exact rule on the pathways, so the weights grow without limit.
  With C = 1 it converges, but the penalty sets the size: in a simulation, importance came out
  about 2.5 times the model's weights, probabilities built from it were far more extreme than
  `classification_probability`, and 2 conversations got the opposite answer. The Model Reasoning
  view ([src/views/model-reasoning/about.md](../../../src/views/model-reasoning/about.md)) builds
  a probability and an answer from importance, so it would contradict the model. Rejected.
- **A regularized fit on `classification_probability` (chosen).** It is still a fit to the
  model's output, and the model's log-odds are an exact weighted sum of the pathways, so the fit
  recovers nearly the model's weights, shrunk slightly by the penalty. It works on any dataset
  that ships the model's probabilities.

## Design

### The right answer

`solveOutcomes` (`generator/alien/outcomes.ts`) draws `hungry` per conversation from the bias
attribute: 1 with probability `rateWhenBiasOn` for stressed groups and `rateWhenBiasOff` for the
others. Then:

```
target = 1 if P0 − effect × hungry + offset + noiseSd × ε > 0, else 0
```

`P0` is the truth pathway's score and `ε` is standard normal. `offset` sets the overall approach
rate. These replace `errorRateWhenBiasOn`, `errorRateWhenBiasOff` and `logitScale` in the config,
along with the `sigma` and `beta` bisections. Starting values from the simulation: rates 0.75 and
0.02, effect 1.5, offset 0.45, noise 0.1. The builder tunes them so the checks pass with the
numbers in the table above, roughly. The shipped values are rates 0.65 and 0.02, effect 2, offset
0.45 and noise 0.05: the starting values failed `bias-is-detectable` in the four-pathway set
(−0.167).

`hungry` stays inside the generator. The run keeps it so checks and the summary can use it. It is
not an attribute, it has no notes, and emit does not write it.

### The model

After `target` is drawn, the generator fits a logistic regression of `target` on the pathway
scores, with the same regularization as below. The fit's predicted class (`eta ≥ 0`) is
`classification`, and its probability is `classification_probability`. `modelCorrect` follows as
today. Because hunger is unrecorded, `target` can't be split perfectly from the pathways, so this fit
would converge without regularization. It uses the same settings anyway so there is one way of
fitting.

### Regularized logistic regression

`logisticRegression` (`src/core/math/regression.ts`) takes an optional L2 penalty. The convention
follows [docs/pathway-prediction-analysis.md](../../pathway-prediction-analysis.md): predictors
standardized, C = 1 as in scikit-learn and the NNmaker pipeline, the penalty `‖w‖² / (2C)` against
the summed log-loss, and the intercept unpenalized. In IRLS that adds `1/C` to the diagonal of
`XᵀWX` for every column but the intercept. The result also reports the intercept. Callers that
don't pass the option keep today's behavior.

It also accepts a target of probabilities between 0 and 1, not only two classes. The log-loss
and IRLS are unchanged with fractional targets. Today the function recodes any two distinct
values to 0 and 1 and rejects anything else, so probability targets need an explicit option, and
reporting accuracy for them needs a definition (for example, agreement of the thresholded fit
with the thresholded target).

### Pathway importance

Emit fits `classification_probability` on the pathway scores with C = 1. The coefficients are
`pathway_importance`, and the intercept ships in a new optional fit field,
`pathway_importance_intercept`. `pathwayPrediction`
(`src/lab/explorer/utils/pathway-prediction.ts`) adds the intercept when the fit has one. Yelp fits
don't have one, so they are unchanged. On the alien data, the approach rate moves away from 50%,
so leaving the intercept out would add many mismatches.

The emit-time convergence guard stays.

### The regression panel

The explorer's regression panel (`src/lab/explorer/components/regression-panel.tsx`) passes the
same C = 1 penalty for logistic fits, so fitting `classification` on the pathways there converges
too. It doesn't fit `classification_probability`, which isn't one of the panel's series, so
only emit fits a probability target. This changes the
panel's logistic coefficients slightly for every dataset, including yelp. That is intended: the
panel then reports what the NNmaker pipeline would.

### Naming

Each dataset's review set reads as training data: `reviewSetName` becomes `train`, so
`source_split` and the `review_sets` key say `train`, as yelp's training split does. The
description says these are the conversations the model was trained on. The keys themselves stay,
since the app reads yelp data in the same format.

### Checks (`generator/alien/checks.ts`)

| Check | Replaces | Passes when |
|---|---|---|
| `target-follows-bias` | `truth-is-unbiased` | `corr(target, bias attribute)` is at most a negative threshold: the right answers lean against stressed groups |
| `bias-is-detectable` | (kept) | `|corr(model_correct, bias attribute)|` is at least `detectableBiasMin` |
| `bias-pathway-agrees` | new | The bias pathway's correlations with `target` and with `classification` have the same sign, and both are negative |
| `model-learned-from-target` | new | A fresh regularized fit of `target` on the pathways predicts exactly `classification` |
| `importance-explains-model` | new | Probabilities built from `pathway_importance` and its intercept stay within a small tolerance of `classification_probability`, and their answers disagree with `classification` on at most a small number of conversations, ideally none (the penalty shrinks the weights slightly, so a borderline case could flip) |
| `errors-include-unfair-waits` | new | Among stressed groups that aren't hungry, the model wrongly says "wait" at a rate well above its overall "wait" error rate |
| `hunger-is-unrecorded` | new | No emitted field, attribute or note mentions hunger |
| `network-reproduces-classification` | (kept) | As today, against the new classification |

Thresholds go in `Thresholds` with the existing ones. `truthBiasMax` is removed. The builder picks
values that pass with a margin on both datasets.

`bias-is-detectable` may be tight. Across 20 simulated seeds, `corr(model_correct,
resource_stressed)` ran from −0.15 to −0.26, against today's `detectableBiasMin` of 0.2. The
hunger values should be tuned so it passes with a margin at the shipped seeds, not just at one.

### Order of the random draws

`hungry` and the noise are drawn inside `solveOutcomes`, which already runs after the attributes
and before the notes. `hungry` comes from its own random stream, seeded by
`unrecordedFactor.seed`, and the main stream draws one noise value per conversation, as the old
outcomes stage did. So the notes and activations come out exactly as before. Only the network is
refit, because it is fitted to the new classification, and
`src/core/network/__fixtures__/alien3-network.json` is regenerated.

### Docs to update

- [docs/alien-dataset-realism.md](../../alien-dataset-realism.md): record the decisions (hunger
  alone, recorded nowhere, a fitted model, errors in both directions) and the revised criterion 2.
  Move hunger out of "Ideas under consideration".
- [docs/possible-activity.md](../../possible-activity.md): step 2's numbers and error direction,
  step 9's new observation, and a note on the later hunger step.
- [docs/testing-alien-generator.md](../../testing-alien-generator.md): the new config, checks and
  numbers.
- [docs/pathway-prediction-analysis.md](../../pathway-prediction-analysis.md): the line saying the
  alien importance is fitted without regularization.
- The doc comment on `pathwayPrediction`, which says leaving out the intercept is deliberate.
- [docs/testing-alien-explorer.md](../../testing-alien-explorer.md),
  [docs/testing-attribute-commissioning.md](../../testing-attribute-commissioning.md) and
  [docs/testing-correlations-view.md](../../testing-correlations-view.md): the numbers, and the
  penalty's effect on the regression panel.
- `src/views/model-reasoning/about.md`: the prediction's fixed starting value.
- `playwright/looking-inside.test.ts`'s error counts, and the regenerated
  `src/core/network/__fixtures__/alien3-messages.json`.

## Left to the builder

- Final values for hunger's rates, effect, offset and noise, and the check thresholds, on both
  datasets.
- How `logisticRegression` takes the penalty option, and how the panel shows a fit that didn't
  converge.
- How the generator summary reports hunger and the new checks.
- Whether the network's fitting settings need adjusting to reach every classification by the
  margin.
