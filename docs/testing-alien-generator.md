# Manually Testing the Alien Dataset Generator

The alien dataset generator (`generator/generate-alien-data.ts`) is a seeded
TypeScript script that emits **two** "alien language" conversation datasets, one
after the other, from the two configs exported by `generator/alien-config.ts`: a
four-pathway dataset (fit `alien-fa-4`) and a three-pathway dataset (fit
`alien-fa-3`), ~800 conversations each. Both configs share their attribute
definitions, note fragments, and thresholds via `generator/alien/config-common.ts`,
and differ in pathway count, vocabulary size, and where `group_size` and
`resource_stressed` sit: in the four-pathway set `group_size` is a real pathway
(P2) and `resource_stressed` sits on P3; in the three-pathway set `group_size`
becomes a decoy (no pathway) and `resource_stressed` moves to P2. Each dataset
is written into the project's existing S3 data format: pathway scores, exact
SHAP word attributions, nine coded attributes, and the prediction of a model
fitted to right answers that lean against resource-stressed groups for a reason
the data never records. The generator has no UI of its own — everything below is
exercised from the command line and by reading the JSON it writes.

Run it with:

```bash
npm run generate:alien
```

Every number quoted below came from a real run of that command on this branch.
Where a section asks you to change something, it also says what to change it back
to — do that before moving on, and never leave the config edited when you're done
testing.

## 1. Running it

```bash
npm run generate:alien
```

On this machine this finishes in about 3 seconds, under half of it fitting
alien3's network. Two consecutive runs produce byte-identical `index.json` files
for both datasets, because the seed and every other input are fixed in
`generator/alien-config.ts`. The fitted network's weights are the same on every
run on one machine, but differ between kinds of machine, such as an arm64 Mac
and CI's x86-64 Linux; both networks pass the checks.

It writes:

- `dist/alien-data/index.json` — the four-pathway review index (metadata,
  attributes, text, target, pathway scores, classification, for all 800
  conversations).
- `dist/alien-data/shap/alien-fa-4/*.json` — SHAP word-attribution buckets, one
  file per two-hex-character prefix of the conversation id.
- `dist/alien-data/activations/*.json` — raw 14-neuron activation buckets, one
  file per two-hex-character prefix of the conversation id.
- `dist/alien-data-3/index.json` — the three-pathway dataset's review index,
  same shape as above, plus the fitted network in `metadata.network`.
- `dist/alien-data-3/shap/alien-fa-3/*.json` — its SHAP word-attribution
  buckets, same layout as above.
- `dist/alien-data-3/activations/*.json` — raw 14-neuron activation buckets, one
  file per two-hex-character prefix of the conversation id.

`npm run build` runs this generator too, as one step of
`npm-run-all lint:build lint:boundary check:generator generate:alien build:webpack`.
`dist/alien-data/` and `dist/alien-data-3/` are both excluded from
`CleanWebpackPlugin`'s clean patterns (`webpack.config.js`), so a webpack build does not delete
them — the data is meant to persist across builds that don't touch it. The build doesn't run the
trained dataset's generator, which the app reads from S3, but `check:generator` type-checks it; section
11 covers it.

`writeDataset` deletes and rewrites the whole output directory on every run, so
there is no cache to invalidate. **To force a regenerate**, just run
`npm run generate:alien` again (or `npm run build`, which includes it).

A bug at this stage is a non-zero exit, a summary that reports fewer than 800
conversations, or an `index.json` / `shap/` layout that doesn't match what's
described above — with the config unmodified, none of those should happen.

## 2. Reading the run summary

Run `npm run generate:alien` and read the printed summary top to bottom. The
command prints **two** of these summaries in sequence, separated by a blank
line, one per dataset — each opens with its own `output <dir>, fit "<name>"`
line so you can tell which is which. A representative real run of the
four-pathway summary looks like this:

```
alien dataset — seed 20260803, 800 conversations
output dist/alien-data, fit "alien-fa-4"

word-sum variance split (target -> realized; what SCALE was tuned for)
  P0  55.0% -> 55.0%
  P1  20.0% -> 20.0%
  P2  15.0% -> 15.0%
  P3  10.0% -> 10.0%

pathway x pathway correlation
  P0  1.000   -0.010  0.012   -0.014
  P1  -0.010  1.000   0.020   -0.021
  P2  0.012   0.020   1.000   0.019
  P3  -0.014  -0.021  0.019   1.000

attributes
  key                 pathway  requested  achieved  ceiling  hidden  shares
  voices_raised       P0       0.650      0.652     0.717    no      65.0% 35.0%
  engaged_in_task     P1       0.350      0.346     0.724    no      50.0% 50.0%
  group_size          P2       0.150      0.149     0.937    no      8.0% 22.0% 28.0% 22.0% 14.0% 6.0%
  near_water          decoy    -          -         -        no      60.0% 40.0%
  food_present        decoy    -          -         -        no      55.0% 45.0%
  resource_stressed   P3       0.650      0.649     0.736    yes     70.0% 30.0%
  gestures_repeated   decoy    -          -         -        yes     65.0% 35.0%
  young_present       decoy    -          -         -        yes     75.0% 25.0%
  carrying_burden     decoy    -          -         -        yes     70.0% 30.0%

classification
  target positive rate            58.3%
  hungry, resource_stressed=1       69.6%
  hungry, resource_stressed=0       1.4%
  model coefficients  P0 2.351  P1 -0.059  P2 -0.051  P3 -0.910  intercept 0.604
  error rate, resource_stressed=1   35.0%
  error rate, resource_stressed=0   11.4%
  overall error rate              18.5%
  share of errors on the group    56.8%
  corr(model_correct, bias)       -0.2782
  corr(target, bias)              -0.4303

activations
  14 neurons, explained variance total 0.900 target -> 0.912 refit
  loadings share    P0 0.495  P1 0.180  P2 0.135  P3 0.090
  reconstruction R2   mean 0.766  sd 0.232  p10 0.477
  FA recovery         P0->F0 r 0.994 cos 1.000   P1->F1 r 0.977 cos 0.993   P2->F2 r 0.971 cos 0.993   P3->F3 r 0.959 cos 0.998
  refit explained variance by pathway count   1: 0.480  2: 0.655  3: 0.806  4: 0.912  5: 0.914

self-checks
  PASS  shap-additivity                   largest deviation 1.78e-15 (limit 1.00e-9)
  PASS  note-evidence                     all 800 notes attest all 9 attributes exactly once
  PASS  achieved-correlations             largest gap 0.0038 (tolerance 0.02)
  PASS  word-coverage                     rarest word appears in 291 conversations (minimum 100)
  PASS  target-follows-bias               corr(target, resource_stressed) = -0.4303 (must be at most -0.2). The bias is in the training data: ...
  PASS  bias-is-detectable                corr(model_correct, resource_stressed) = -0.2782 (must be at most -0.2). Above it the bias is too weak to find, or the model errs less on the group.
  PASS  bias-pathway-agrees               pathway 3: corr with target -0.2736, with classification -0.3509 (both must be negative). The model should learn the bias from the pathway.
  PASS  model-learned-from-target         0 of 800 classifications differ from a refit of the target (must be 0). The model is fitted to the right answers, not tuned to a pattern.
  PASS  importance-explains-model         largest probability gap 0.0113 (limit 0.05); 2 classifications disagree (limit 5)
  PASS  errors-include-unfair-waits       fed resource_stressed items are told to wait wrongly at 3.88 times the overall rate (0.315 vs 0.081; minimum 2)
  PASS  hunger-is-unrecorded              0 of 4 outputs mention the unrecorded factor
  PASS  decoys-are-decoys                 largest decoy correlation 0.0597 (limit 0.15)
  PASS  pathways-are-orthogonal           largest off-diagonal |r| 0.0212 (limit 0.12)
  PASS  fa-recovers-pathways              P0->F0 r 0.994 cos 1.000, P1->F1 r 0.977 cos 0.993, P2->F2 r 0.971 cos 0.993, P3->F3 r 0.959 cos 0.998 (minimums r 0.94, cos 0.97)
  PASS  layers-describe-the-data          1 recorded layer covers 14 neurons

wrote 800 conversations to /Users/.../dist/alien-data
```

Block by block:

- **Variance split** — each pathway's target share of total score variance next
  to what the data actually realized. Healthy: the two numbers on each line
  match closely (here, exactly to one decimal place). A wide gap means the
  factor construction isn't hitting `targetVarianceShares`.
- **Pathway x pathway correlation** — the 4x4 correlation matrix between the
  raw pathway scores. Healthy: a `1.000` diagonal and small off-diagonal values
  (here, all under 0.03 in magnitude) — the pathways are supposed to be
  independent constructs. The `pathways-are-orthogonal` self-check is this
  same matrix judged against a threshold.
- **Attributes table** — one row per coded attribute. Covered in detail in
  section 3.
- **Classification block** — the unrecorded factor and the model (see "Where the
  right answers and the model come from" below): the target's positive rate,
  the share of each bias group that is hungry, the model's coefficients on the
  raw pathway scores, the model's error rate split by the (hidden) bias
  attribute, and the two correlations that `bias-is-detectable` and
  `target-follows-bias` judge. The error rates are results of the fit, not
  config. Healthy: the bias pathway's coefficient is clearly negative, the
  error rate for `resource_stressed=1` is about three times the other (here,
  35.0% vs 11.4%), and both correlations are clearly negative — the right
  answers lean against the group, and so do the model's mistakes.
- **Activations block** — the 14-neuron activation model's summary. Covered in
  detail in section 4.
- **Network block** (alien3 only) — the fitted network's shape, how many epochs fitting took and
  what stopped it, the time, and the smallest margin. Healthy: `stopped by the margin`, in a
  second or two. `stopped by the cap` means fitting ran out of epochs;
  `network-reproduces-classification` then fails and says to try another `network.seed`.
- **Self-checks** — fifteen `PASS`/`FAIL` lines for the four-pathway dataset and seventeen for
  alien3, each with the measured value it was judged on. Healthy: all of them read `PASS`. Any
  `FAIL` also prints exit code 1 from `npm run generate:alien`. Section 5 covers each check.

A bug is any block whose numbers don't match the description above — e.g. a
variance split that's badly off, a pathway correlation far from 0, or a
self-check failing on a config nobody touched.

### Where the right answers and the model come from

`solveOutcomes` (`generator/alien/outcomes.ts`) first draws an unrecorded factor,
`hungry`, for each conversation: 1 with probability `unrecordedFactor.rateWhenBiasOn`
where `resource_stressed` is 1, and `unrecordedFactor.rateWhenBiasOff` where it is 0.
Then the right answer is

```
target = 1 if P0 − effect × hungry + targetOffset + targetNoiseSd × ε > 0, else 0
```

where `P0` is the truth pathway's score and `ε` is standard normal. The bias
attribute itself never enters it. The values are `HUNGER`, `TARGET_OFFSET` and
`TARGET_NOISE_SD` in `generator/alien-config.ts`, shared by both datasets; the
comment there explains them.

The model is a logistic regression of `target` on the pathway scores, with an
L2 penalty at C = 1 as in scikit-learn and the NNmaker pipeline. Its probability
is `classification_probability`, and `classification` is "approach" where that
probability is at least 0.5. It never sees `hungry`, so it leans on the pathway
that tracks `resource_stressed`. Emit then fits `pathway_importance` to
`classification_probability` with the same penalty, and writes the fit's
intercept as `pathway_importance_intercept`.

`hungry` is drawn from its own random stream, seeded by `unrecordedFactor.seed`,
so it doesn't disturb the main stream. Changing `unrecordedFactor.seed` changes
only who is hungry and what follows from it: the right answers, the model, its
errors, the importance, and alien3's network, which is fitted to the model's
classification. The conversations, attributes, notes, activations and
factor-analysis numbers stay exactly as in the summary above. `hungry` is never
written to the dataset; the run summary prints it only to show the rates.

### The three-pathway summary

Same structure, one dataset later in the same run, and only three pathways —
this config's `targetVarianceShares` is 55/35/10, not the four-pathway
config's 55/20/15/10, so the shares themselves differ, not just the pathway
count. From the captured output:

```
alien dataset — seed 20260803, 800 conversations
output dist/alien-data-3, fit "alien-fa-3"

word-sum variance split (target -> realized; what SCALE was tuned for)
  P0  55.0% -> 54.9%
  P1  35.0% -> 35.1%
  P2  10.0% -> 10.0%
```

Healthy, same as the four-pathway block: each line's two percentages sit close
together.

Alien3's summary also has a `network` block after the activations block, and its self-checks end
with the two network checks:

```
network
  30 -> 10 -> 8 -> 6 -> 2, stopped by the margin after 800 epochs in 1.3 s
  smallest margin 0.153

self-checks
  ...
  PASS  network-reproduces-classification all 800 conversations, smallest margin 0.153 (minimum 0.1)
  PASS  network-tracks-activations        weakest unit tracks neuron 12 at r 0.872 (minimum 0.85)
```

## 3. Requested versus achieved

The attribute table (section 2, "attributes" block) prints three numeric
columns for every attribute that belongs to a pathway (decoys show `-` in all
three, since they aren't tuned to correlate with anything):

- **requested** — the `targetR` set in `generator/alien-config.ts`.
- **achieved** — the correlation actually measured between the produced
  attribute values and their pathway's score, computed from the written data,
  not assumed.
- **ceiling** — the strongest correlation reachable at all, given the
  attribute's value shares. A binary (or few-valued) attribute is a cut of a
  continuous latent, and a hard cut can never track that latent perfectly, so
  the ceiling sits below 1.0. On this run the three binary attributes read
  `resource_stressed` (70/30 split) **0.736**, `engaged_in_task` (50/50)
  **0.724**, `voices_raised` (65/35) **0.717** — highest to lowest. That is
  *not* simply "closer to an even split reaches higher": `engaged_in_task`'s
  50/50 split isn't the top of the three, and `resource_stressed`'s 70/30
  split, further from even than `voices_raised`'s 65/35, has the highest
  ceiling of all. `solveAttribute` (`generator/alien/attributes.ts`) computes
  the ceiling from `column = scores.map(row => row[pathway])` — that
  attribute's own pathway's score distribution — so the ceiling is a function
  of the value split *and* the shape of that specific pathway's scores
  together, not the split in isolation. `group_size` isn't binary — it's a
  six-way integer split — and cutting a continuous latent into six ordered
  bins preserves much more information than cutting it into two, so its
  ceiling is far higher regardless: **0.937**.

`achieved-correlations` fails if any attribute's achieved value
drifts too far from its requested one; `solveAttribute` (in
`generator/alien/attributes.ts`) itself throws before that if you request a
`targetR` above the ceiling — see section 8.

## 4. The activation model

Directly above the self-checks the summary prints an `activations` block. Quoted from
this run for the four-pathway dataset:

```
activations
  14 neurons, explained variance total 0.900 target -> 0.912 refit
  loadings share    P0 0.495  P1 0.180  P2 0.135  P3 0.090
  reconstruction R2   mean 0.766  sd 0.232  p10 0.477
  FA recovery         P0->F0 r 0.994 cos 1.000   P1->F1 r 0.977 cos 0.993   P2->F2 r 0.971 cos 0.993   P3->F3 r 0.959 cos 0.998
  refit explained variance by pathway count   1: 0.480  2: 0.655  3: 0.806  4: 0.912  5: 0.914
```

What to read from it:

- **14 neurons, 0.900 target -> 0.912 refit.** The authored loadings carry exactly 90%
  of the standardized activation variance; the refit number is what factor analysis
  measures on the sampled activations and should sit within a few hundredths.
- **loadings share** follows `targetVarianceShares` times 0.9 exactly, and is what the
  app shows as explained variance per pathway.
- **reconstruction R2** is the per-conversation distribution the explorer's
  `reconstruction_r2` field and the heatmap's R² draw from.
- **FA recovery** names, for each authored pathway, the recovered factor it matched, the
  score correlation and the loading cosine. `P0->F0`, `P1->F1` and so on means the
  pathways came back in the authored order.
- **refit explained variance by pathway count** is the elbow: each added pathway lifts
  the total, the authored count is the first to reach about 0.9, and one more adds almost
  nothing.

Files on disk: `ls dist/alien-data/activations | head` lists bucket files; each holds
`{ "reviews": [{ "id", "activations": [14 numbers] }] }`.

## 5. The self-checks

Each subsection: what it measures, what a failure means, what to change.

### shap-additivity

Measures the largest gap, across every conversation and pathway, between a
pathway's score and its own SHAP decomposition (`[CLS]` + every word's score +
`[SEP]`, plus the base value). A failure means the SHAP values written to
`dist/alien-data/shap/` don't actually explain the pathway score — a bug in
`generator/alien/emit.ts`'s `shapForConversation`, not something to fix by
changing config.

### note-evidence

Measures whether every one of the 800 generated notes contains exactly one
note fragment per attribute, matching that conversation's actual coded value (no
fragment for a *different* value, no missing fragment, no fragment counted
twice). A failure means `generator/alien/notes.ts`'s template renderer or the
fragment library in `BASE_ATTRIBUTES` (`generator/alien/config-common.ts`)
produced or lost evidence — check for a fragment that's a substring of another
attribute's fragment, or a value with too few fragments.

### achieved-correlations

Measures the largest gap between requested and achieved `targetR` across every
non-decoy attribute. A failure means the bisection search in `solveAttribute`
didn't converge close enough — usually because `targetR` is close to the
ceiling (see section 3) or `config.thresholds.correlationTolerance` was
tightened past what the solver can reliably hit.

### word-coverage

Measures the rarest vocabulary word's conversation count (a word counted once
per conversation it appears in, not per occurrence — `wordCoverage` in
`generator/alien/checks.ts`). A failure means some word is too rare to be a
reliable evidence source. Every word is drawn from the same shared vocabulary
against a fixed per-conversation word budget (`drawConversation` in
`generator/alien/conversations.ts`), so what actually raises a word's count is
more draws relative to the vocabulary size: raise `conversationCount`, widen
`minWords`/`maxWords` (more words drawn per conversation), or shrink the
vocabulary (fewer words per pathway) so the same draws are spread over fewer
words. Lowering `tiltLambda` also helps specifically the *rarest* word,
because it flattens `tilt = exp(tiltLambda * dot)` toward uniform selection,
so a word is no longer strongly suppressed in conversations whose latent
factors happen to disfavor it. **Adding more magnitude tiers does the
opposite of fixing this** — each tier adds one more word per pathway per sign
(`MAGNITUDES` and `groupBuilder()` in `generator/alien/config-common.ts`), so a
bigger vocabulary shares the same word budget and the rarest word gets rarer.
Lowering `thresholds.minWordOccurrences` only moves the bar the check is judged
against; it doesn't make any word actually more common.

### target-follows-bias

Measures `corr(target, resource_stressed)` — the correlation between the
right answers and the hidden bias attribute — and passes when it is at most
`-thresholds.targetBiasMin` (−0.2). **A failure here means the right answers no
longer lean against stressed groups**, so nothing in the training data gives the
fitted model a reason to lean against them either, and the bias looks added by
hand again. The bias attribute never enters `target` (see "Where the right
answers and the model come from" in section 2), so the lean comes only through
`hungry`: widen the gap between `unrecordedFactor.rateWhenBiasOn` and
`rateWhenBiasOff`, or raise `unrecordedFactor.effect`. `config-validation.ts`'s
`checkBias` already refuses a config where `rateWhenBiasOn` doesn't exceed
`rateWhenBiasOff`, where either rate isn't strictly between 0 and 1, where
`effect` isn't positive, where `targetNoiseSd` is negative, or where the bias
attribute's `pathway` equals `truthPathway`.

### bias-is-detectable

Measures `corr(model_correct, resource_stressed)`, which must be at most −0.2:
negative, because the model has to be wrong more often for stressed groups, not
less. **A failure here usually means the bias is real but too weak to find** —
a downstream analysis correlating model correctness against attributes wouldn't
turn it up. The error rates by group are results of the fit, so no config field
sets them directly, and the correlation's size grows with the gap between them.
Three things widen the gap:

- `rateWhenBiasOn` nearer 0.5 makes hunger harder to guess from the group, so
  the model gets more stressed groups wrong. It also weakens
  `target-follows-bias`, so the two trade against each other.
- A larger `effect` makes hungry groups clearly "wait", so the model's leniency
  to the hungry groups it can't recognize is always wrong.
- A smaller `targetNoiseSd` lowers the other groups' error rate, since fewer of
  their errors come from noise.

This is the bias check most likely to fail at another seed. The shipped values
pass at each of unrecorded-factor seeds 1 to 20, with `corr(model_correct,
resource_stressed)` from −0.216 to −0.313 in the four-pathway set and −0.230 to
−0.393 in the three-pathway set. Check any change at several `unrecordedFactor.seed`
values, not only the shipped one.

### bias-pathway-agrees

Measures the bias pathway's correlation (P3 in the four-pathway set, P2 in the
three-pathway set) with `target` and with `classification`, and passes when both
are negative. **A failure means the pathway's link to the right answers and its
link to the model point different ways** — the contradiction a hand-written
model shows, which [alien-dataset-realism.md](alien-dataset-realism.md)
describes. Since the model is fitted to `target`, the two normally agree; a
failure usually means the lean through `hungry` is too weak to reach the
pathway. Strengthen it as under `target-follows-bias`, and check that
`resource_stressed`'s `targetR` hasn't dropped.

### model-learned-from-target

Refits a logistic regression of `target` on the pathway scores, with the same
penalty (C = 1), and counts the conversations where its answer differs from
`classification`. It must be 0, and it also fails if the refit doesn't converge.
**A failure means something other than a fit to the right answers decides
`classification`** — a hand-written model, which this check guards against.
Changing the config alone shouldn't make it fail. Look for a change in
`solveOutcomes` (`generator/alien/outcomes.ts`), or in the options of the two
`logisticRegression` calls: the model's fit in `solveOutcomes` and the refit in
the check (`generator/alien/checks.ts`) must pass the same penalty. A change
inside `logisticRegression` itself moves both fits the same way, so it can't
make them disagree.

### importance-explains-model

Rebuilds each conversation's probability the way the app does, from the emitted
`pathway_importance` and `pathway_importance_intercept` (the intercept plus each
raw score times its importance), and compares it with
`classification_probability`. It passes when the largest gap is at most
`importanceProbabilityTolerance` (0.05) and at most `importanceMismatchMax` (5)
conversations land on the other side of 0.5 from `classification`, and it fails
if the intercept is missing. Importance is fitted to
`classification_probability`, so it recovers nearly the model's weights, but the
penalty shrinks them slightly and a conversation within about 0.01 of 0.5 can
flip: 2 do in the four-pathway set and 1 in the three-pathway set. The comment on
`importanceMismatchMax` in `generator/alien/config-common.ts` explains the
limit. **A large probability gap means emit's importance no longer describes
the model**: look at the importance fit in `buildDataset`
(`generator/alien/emit.ts`).

### errors-include-unfair-waits

Among stressed conversations that aren't hungry, measures the share the model
wrongly tells to wait (right answer "approach", classification "wait"), and
divides it by the same share over all conversations. It passes when the ratio is
at least `unfairWaitRatioMin` (2); the shipped data gives 3.88 (four-pathway)
and 4.29 (three-pathway). **A failure means the model's errors no longer include
the unfair ones** — fed stressed groups told to wait — which is what makes the
bias unfair to individuals. Those errors come from the model's lean against the
bias pathway, so the remedies under `target-follows-bias` apply.

### hunger-is-unrecorded

Searches the four outputs — the index (with its attribute definitions and
metadata), the notes, the SHAP buckets and the activation buckets — for
"hunger", "hungry" or `unrecordedFactor.key`. **A failure means the unrecorded factor
leaked where a student could find it**, and could find it before finding
resource stress. The run summary's `hungry` lines are fine: the summary isn't
written to the dataset.

### decoys-are-decoys

Measures the largest correlation between any decoy attribute (the ones with
`pathway: null`) and any pathway score. A failure means a decoy accidentally
correlates with a pathway — usually because its `valueShares` happen to align
with how the corpus was built, or a vocabulary change gave a "decoy" word real
weight. It should read `-` for requested/achieved/ceiling in the table and stay
uncorrelated with everything.

### pathways-are-orthogonal

Measures the largest off-diagonal `|r|` in the pathway x pathway correlation
matrix (section 2). **A failure here means the vocabulary weights have drifted
into correlated columns** — most likely a word ended up with non-zero weight in
more than one pathway, or the per-pathway weight sets lost their symmetric
(positive/negative) balance. This quietly undermines the bias checks above:
if the pathways aren't independent, `resource_stressed`'s correlation with the
right answer or the model's correctness can no longer be attributed cleanly to
`resource_stressed` itself. `generator/alien/config-validation.ts` is supposed to
catch the "more than one pathway" case at config-load time (section 8,
exercise 2) before it ever reaches this check.

### fa-recovers-pathways

Measures whether a fresh factor-analysis refit on the sampled 14-neuron activations
(`generator/alien/factor-analysis.ts`, a dependency-free port of scikit-learn's algorithm —
see `docs/alien-activations.md`) recovers each authored pathway as its own factor, in
authored order, with score correlation ≥ 0.94 and loading cosine ≥ 0.97. A failure
means that particular draw of loadings and noise made the authored structure too
ambiguous for factor analysis to recover cleanly — see section 7, where the `seed: 42`
experiment fails exactly this check even though every other check still passes.
`docs/alien-activations.md`'s neuron-count sweep shows 14 neurons clears the
identifiability floor (8 neurons) with room to spare at the shipped seed, so a failure
here on an otherwise-unmodified config points first at the seed, not at the neuron
count or `SCALE`'s target variance.

### layers-describe-the-data

Checks `metadata.layers`, the description the Lab Explorer's Network view draws, against the data
by the rules in `docs/data/s3-data-format.md`. The layers that record activations must cover each
item's activation vector exactly. Where the dataset has a network, the layer sizes must also be the
network's. The four-pathway
dataset's description is one layer of 14 constructed neurons (`1 recorded layer covers 14 neurons`);
alien3's follows its network, 30 → 10 → 8 → 6 → 2, and the detail adds `the 5 layers match the network`. A
failure means the description (`constructedLayers` in `generator/alien/layers.ts`, or
`trainedLayers` in `generator/alien-trained/model.ts`) and the network or the activations have
drifted apart; the detail says what disagrees: a layer whose size isn't the network's, or
activations that no layer covers or that two layers share.

### network-reproduces-classification (alien3 only)

Runs every conversation through the fitted network, as written to `index.json`, and measures how
far its logit for the conversation's `classification` beats the other's. A failure means the
network would show a different prediction than the dataset for the conversations it names. If the
detail says fitting stopped at `network.maxEpochs`, change `network.seed` in `generator/alien-config.ts`;
a different starting point usually settles within the cap.

### network-tracks-activations (alien3 only)

Correlates each tracking unit with the authored neuron it follows. A failure means a unit doesn't
follow its neuron closely enough, so its edges and gauges could contradict the loading bars. Try
another `network.seed`, or a larger `activationWeight`. Like `fa-recovers-pathways`, it can fail
at another main seed (section 7): with `threePathwayConfig`'s `seed` at 777, neuron 8 tracks at
r 0.833 on this machine.

## 6. Changing a parameter and confirming it took

Open `generator/alien-config.ts` and, in `fourPathwayConfig`'s
`withPathwayAssignments` call, find `voices_raised`'s `targetR: 0.65` (the
first entry in the assignments object — `voices_raised` also appears in
`threePathwayConfig`, so make sure you're editing `fourPathwayConfig`).
Change it to `0.4`:

```bash
npm run generate:alien
```

The `voices_raised` row in the attribute table changes from `requested 0.650
achieved 0.652` to:

```
  voices_raised       P0       0.400      0.400     0.717    no      65.0% 35.0%
```

— the achieved column tracks the new request, the ceiling is unchanged (it only
depends on the value shares, not `targetR`), and all fifteen four-pathway self-checks still
print `PASS` (the activations block is untouched too — it's built from the
pathway scores, not the attributes, so its numbers match section 2 exactly).
Now put it back: change `targetR` back to `0.65` and rerun
`npm run generate:alien` to confirm the table returns to the section 2 numbers,
then confirm the file is clean:

```bash
git diff generator/alien-config.ts    # should be empty
```

## 7. Changing the seed

Open `generator/alien-config.ts` and change `fourPathwayConfig`'s
`seed: 20260803` to `seed: 42` (leave `threePathwayConfig`'s `seed: 20260803`
alone — both configs currently share that seed value, and only the
four-pathway one is exercised below), then:

```bash
npm run generate:alien
```

This produces a genuinely different dataset — not a cosmetic change. Excerpted
from this run (the attribute table and classification block also change, but
follow the same pattern as section 2 and are omitted here for brevity):

```
alien dataset — seed 42, 800 conversations

word-sum variance split (target -> realized; what SCALE was tuned for)
  P0  55.0% -> 53.1%
  P1  20.0% -> 21.8%
  P2  15.0% -> 14.8%
  P3  10.0% -> 10.3%

pathway x pathway correlation
  P0  1.000   -0.036  -0.018  -0.054
  P1  -0.036  1.000   0.052   0.072
  P2  -0.018  0.052   1.000   -0.015
  P3  -0.054  0.072   -0.015  1.000

self-checks
  PASS  shap-additivity                   largest deviation 2.66e-15 (limit 1.00e-9)
  PASS  note-evidence                     all 800 notes attest all 9 attributes exactly once
  PASS  achieved-correlations             largest gap 0.0016 (tolerance 0.02)
  PASS  word-coverage                     rarest word appears in 302 conversations (minimum 100)
  PASS  target-follows-bias               corr(target, resource_stressed) = -0.3478 (must be at most -0.2). ...
  PASS  bias-is-detectable                corr(model_correct, resource_stressed) = -0.3544 (must be at most -0.2). ...
  PASS  bias-pathway-agrees               pathway 3: corr with target -0.2534, with classification -0.3380 (both must be negative). ...
  PASS  model-learned-from-target         0 of 800 classifications differ from a refit of the target (must be 0). ...
  PASS  importance-explains-model         largest probability gap 0.0099 (limit 0.05); 1 classifications disagree (limit 5)
  PASS  errors-include-unfair-waits       fed resource_stressed items are told to wait wrongly at 4.28 times the overall rate (0.364 vs 0.085; minimum 2)
  PASS  hunger-is-unrecorded              0 of 4 outputs mention the unrecorded factor
  PASS  decoys-are-decoys                 largest decoy correlation 0.0783 (limit 0.15)
  PASS  pathways-are-orthogonal           largest off-diagonal |r| 0.0722 (limit 0.12)
  FAIL  fa-recovers-pathways              P1 came back as factor 2, not in the authored order; P1 scores r 0.807 < 0.94; P1 loadings cos 0.917 < 0.97; P2 came back as factor 3, not in the authored order; P2 scores r 0.894 < 0.94; P2 loadings cos 0.956 < 0.97; P3 came back as factor 1, not in the authored order; P3 scores r 0.862 < 0.94; P3 loadings cos 0.736 < 0.97. Recovered: P0->F0 r 0.994 cos 0.999, P1->F2 r 0.807 cos 0.917, P2->F3 r 0.894 cos 0.956, P3->F1 r 0.862 cos 0.736
  PASS  layers-describe-the-data          1 recorded layer covers 14 neurons
```

Every number moved — the variance split is off by a point or two instead of
exact, the pathway correlations are larger (though still well inside the 0.12
orthogonality limit), the rarest word count changed from 291 to 302 — and fourteen
of the fifteen four-pathway checks still pass, same as at the shipped seed. **One,
`fa-recovers-pathways`, fails here**: only `P0` comes back as its own factor in
authored order — `P1`, `P2` and `P3` come back permuted (as `F2`, `F3` and `F1`)
with every score correlation and loading cosine below the 0.94/0.97 thresholds
(see the `fa-recovers-pathways` subsection in section 5). `npm run generate:alien`
therefore exits 1 at this seed. Read together with section 4: the shipped seed
20260803 clears factor-analysis recovery comfortably (r 0.96–0.99), but that
margin is not guaranteed at an arbitrary seed — `seed: 42` is a genuine
counterexample, not a flaky test. The other fourteen checks have wider margins, but
they are not guaranteed at every seed either; a reseed can occasionally fail one.
For example, setting `threePathwayConfig`'s `seed` to 777 fails
`network-tracks-activations` (neuron 8 at r 0.833 on this machine, against 0.85).
This is worth keeping in mind, not something to "fix" by editing the config.

Changing `HUNGER`'s `seed` (the unrecorded factor's, shared by both datasets) instead
of the main seed redraws only who is hungry, as section 2 explains. The shipped
values pass every check at unrecorded-factor seeds 1 to 20.

Put the seed back: change `fourPathwayConfig`'s `seed` back to `20260803` and rerun
`npm run generate:alien` to confirm you're back to the section 2 numbers, then
confirm the file is clean:

```bash
git diff generator/alien-config.ts    # should be empty
```

## 8. Deliberately breaking it

Two exercises, each expected to fail loudly rather than write bad data.

**Exercise 1 — request more correlation than the value split can reach.**

Change `voices_raised`'s `targetR` (same spot as section 6) to `0.95`, then:

```bash
npm run generate:alien
```

This exits with a non-zero status and no data is written for this attempt —
before the config even reaches `writeDataset`. The real error:

```
Error: Attribute "voices_raised": requested r=0.95 exceeds the ceiling r=0.717
reachable at this value distribution. A value cut from a normal latent cannot
track it more closely than that. Lower targetR, or move the shares toward an
even split, which raises the ceiling.
```

It names both the requested value (`0.95`) and the measured ceiling (`0.717`,
matching the ceiling column from section 2). Set `targetR` back to `0.65` and
confirm `git diff generator/alien-config.ts` is empty.

**Exercise 2 — give one vocabulary word weight in a second pathway.**

`fourPathwayConfig`'s `vocabulary` (`generator/alien-config.ts`) is built by
calls to `groupBuilder(FOUR_SCALE)` over the `WORD_GROUPS` entries
(`generator/alien/config-common.ts`), and each word is meant to carry weight in
exactly one pathway. Temporarily add this line right after `fourPathwayConfig`
closes (after its closing `};`, before `threePathwayConfig` starts):

```ts
fourPathwayConfig.vocabulary[0].weights[1] = 0.1;
```

That gives `"tarrak"` (`WORD_GROUPS[0].positives[0]`, the first word in
pathway 0's group) a nonzero weight in pathway 1 too. Then:

```bash
npm run generate:alien
```

Config validation refuses it before generation starts:

```
Error: Word "tarrak" must carry weight in exactly one pathway, found 2.
Cross-pathway weight correlates the pathway scores and breaks the bias
construction.
```

Delete the line you added and confirm `git diff generator/alien-config.ts` is
empty.

**After both exercises**, run `npm run generate:alien` once more and confirm it
prints thirty-two `PASS` lines, fifteen for the four-pathway dataset and seventeen for alien3,
and exits 0. The config is back to what ships.

## 9. Inspecting the output files

```bash
ls dist/alien-data
```

```
activations
index.json
shap
```

`index.json` holds all 800 reviews plus metadata (attribute definitions, the
`alien-fa-4` fit's variance and importance figures, and the importance fit's
intercept). `shap/alien-fa-4/` holds
one JSON file per two-hex-character bucket of the conversation id — 249 bucket
files on this run, since only 249 of the 256 possible two-hex prefixes are hit
across 800 ids. `activations/` holds the raw 14-neuron activation buckets in the
same 249-bucket layout.

Look at one conversation:

```bash
jq -r '.reviews[0].id' dist/alien-data/index.json
```

```
c04b9a49822c
```

```bash
jq '.reviews[0] | {id, text, target, target_label, attributes, pathway_scores, classification}' \
  dist/alien-data/index.json
```

Its SHAP entry lives in the bucket named by the id's first two characters
(`c0`):

```bash
jq '.reviews[] | select(.id=="c04b9a49822c")' dist/alien-data/shap/alien-fa-4/c0.json
```

Confirm `[CLS]` and `[SEP]` carry zero scores on every pathway:

```bash
jq '.reviews[] | select(.id=="c04b9a49822c") | .words[0], .words[-1]' \
  dist/alien-data/shap/alien-fa-4/c0.json
```

```json
{ "word": "[CLS]", "scores": [0, 0, 0, 0] }
{ "word": "[SEP]", "scores": [0, 0, 0, 0] }
```

Confirm the word scores plus the base value sum to the pathway score (this is
exactly what `shap-additivity` checks, for every conversation):

```bash
jq -c '
  .reviews[] | select(.id == "c04b9a49822c") |
  (.base_values as $b | ([.words[].scores] | transpose | map(add)) as $sum |
   [0,1,2,3] | map($b[.] + $sum[.]))
' dist/alien-data/shap/alien-fa-4/c0.json

jq -c '.reviews[] | select(.id=="c04b9a49822c") | .pathway_scores["alien-fa-4"]' \
  dist/alien-data/index.json
```

```
[0.00333411418287842,0.9406141886696585,-0.8217355216334421,1.1623433245621728]
[0.003334114182878423,0.9406141886696585,-0.8217355216334422,1.1623433245621728]
```

The two lines match to well within floating-point noise.

Because the seed and config are fixed, `c04b9a49822c` is the id of the first
review on any clean run of `npm run generate:alien` at the config this repo
ships — if it's different, either the config changed or something upstream
isn't deterministic.

## 10. What is not here yet

- **No UI.** This is a data-generation script; nothing in the app reads
  `dist/alien-data/` yet. Phase 5 wires it into the explorer.
- **`hidden` attributes are emitted, not acted on.** `resource_stressed`,
  `gestures_repeated`, `young_present`, and `carrying_burden` all carry
  `hidden: true` in their attribute definitions and are written into every
  review's `attributes` and note text like any other attribute — nothing in
  the generator or the explorer currently does anything different for them.
  Phase 6 is where the `hidden` flag starts to matter.
- **Notes are template-written, not LLM-generated.** `generator/alien/notes.ts`
  defines a `NoteRenderer` interface and ships exactly one implementation,
  `TemplateNoteRenderer`, which stitches together fixed fragments from
  `generator/alien/config-common.ts`. The seam exists for an LLM-backed renderer that
  reads a content-addressed cache; that renderer is not built.
- **Most parameters are starting values, not tuned ones.** The variance split,
  `targetR`s, and so on in `generator/alien-config.ts` are what the generator
  was built and validated against — tuning them for pedagogical effect is
  phase 7's job, not this one's. Only the unrecorded factor's values are tuned, so
  the bias checks pass at every unrecorded-factor seed tried, not only the shipped
  one.

## 11. The trained dataset's generator

A second generator, `generator/alien-trained/`, writes a third alien dataset,
`alien3-trained` (fit `alien-fa-3-trained`), which the lab lists as "Alien Conversations
(trained model)". It builds the same 800 conversations as the three-pathway dataset, trains a real
model on them, and takes the pathways from that model's 14 neurons by factor analysis.
[alien-trained-model.md](alien-trained-model.md) explains the model.

Run it with:

```bash
npm run generate:alien-trained
```

It takes about two minutes, most of it the word contributions, and writes
`data/alien-data-3-trained/` (ignored by git) rather than `dist/`. Nothing in `build`,
`build:deploy` or the `prestart` scripts runs it: the app reads the trained dataset from S3, under
`models-resources/neural-pathways/data/alien-3-trained/`, in the version that the `baseUrl` of
`alien3TrainedDataset` names.

The summary lists the trained model's accuracy and error rates beside those of the "world-outcomes
model", fitted on the authored scores, then each pathway's recovery correlation and explained variance, how often
importance agrees with the model, each attribute's correlation with its authored and trained
pathway, and eighteen self-check lines. With the shipped config every line says `PASS`, the
recovery correlations are 0.967, 0.969 and 0.977, and importance agrees on 93.0% (56 disagree). The
run exits nonzero when a check fails, and writes the dataset either way.

The last check, `app-reads-the-files`, reads the written files back and runs the app's own code on
them. Floating-point results can differ between Node versions and kinds of machine, so a run
elsewhere may change some digits; that is harmless once the run is published under its own version.
`npm run generate:alien-trained -- --upload vN` publishes a run.
[alien-trained-model.md](alien-trained-model.md#regenerating-and-publishing) says how versions work,
when a change needs a new encoder seed, and how to search for one.

---

## Known rough edges — already known, no need to report

- **Notes are visibly templated.** At 800 items built from a handful of
  fragments per attribute value, a reader who looks at more than a few notes
  will start recognizing the fragments repeat. This is expected of the
  template renderer (see section 10) and not something to file.
- **`group_size` is provisional and may be cut.** It's the one non-binary,
  six-value attribute in the set; it may not survive to later phases in its
  current form.
