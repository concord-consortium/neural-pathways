# Manually Testing the Alien Explorer

A walkthrough for checking the second dataset — generated "alien conversations" —
that now sits alongside the Yelp reviews. It covers getting to the alien explorer,
reading a conversation, searching, and (the main event) using the Correlations view
to find a bias that was deliberately planted in the data generator: the model
is wrong far more often on conversations where `resource_stressed` is true.

As in `docs/testing-correlations-view.md`, **`r`** is the correlation between two
things (-1 to 1, 0 meaning no relationship) and **`n`** is how many conversations a
number was computed from.

## 1. Getting there

Run:

```bash
npm start
```

`start` has a `prestart` hook that runs `npm run generate:alien` first, so the alien
data is regenerated every time — now **two** datasets, one after the other. On the
run used for this document, the generator printed:

```
alien dataset — seed 20260803, 800 conversations
output dist/alien-data, fit "alien-fa-4"
```

followed eventually by `wrote 800 conversations to .../dist/alien-data`, then a
second summary opening

```
alien dataset — seed 20260803, 800 conversations
output dist/alien-data-3, fit "alien-fa-3"
```

followed by `wrote 800 conversations to .../dist/alien-data-3`, and then webpack
compiled and served the app at `http://localhost:8080`.

- Open `http://localhost:8080/lab.html`. The heading reads **Neural Pathways
  Lab**, with six links: **Heatmap**, **Explorer**, **Alien Explorer (4
  pathways)**, **Alien Explorer (3 pathways)**, **Alien Explorer (trained
  model)**, and **Student app**. (The root `http://localhost:8080/` is the
  student app, not this page.) The **Alien Explorer (4
  pathways)** link points at `explorer.html#dataset=alien`; **Alien Explorer (3
  pathways)** points at `explorer.html#dataset=alien3`, and **Alien Explorer (trained
  model)** at `explorer.html#dataset=alien3-trained`.
- Click **Alien Explorer (4 pathways)**. The `Dataset:` dropdown reads **Alien
  Conversations (4 pathways)**, the results header reads **`800 of 800`**, and
  the address bar settles on `explorer.html#dataset=alien&fit=alien-fa-4`.
- Load a bare `http://localhost:8080/explorer.html` (no hash) instead. This is
  still Yelp: the dropdown reads **Yelp Reviews** and the results header reads
  **`6427 of 6427`**.
- With the alien dataset open, switch the `Dataset:` dropdown back to **Yelp
  Reviews**. The `#dataset=alien` part disappears from the URL entirely — the
  address became `explorer.html#fit=train-fa-6`, not
  `explorer.html#dataset=yelp&fit=train-fa-6`. Switching the dropdown the other way
  (Yelp → Alien) adds `#dataset=alien` back.

**Bug to report:** a bare `explorer.html` showing alien conversations, or
`#dataset=alien` still present in the address after switching to Yelp Reviews.

## 2. What a conversation looks like

With the alien dataset loaded, the results list shows 800 rows of alien-language
snippets, e.g. `hakku sooma ulash arvek tarrak blikka tisshak ledda mirrek ganneth
nembu arvek h...`. Click the first one.

- A meta row above the text carries three labels: the **right answer** (e.g.
  `wait`), the **prediction badge** — `predicted: wait (38.7%)` in the
  conversation observed here — and a small `train` source tag. The percentage is the
  model's probability of `approach`, so a `wait` prediction reads below 50%. The
  badge follows the `predicted: approach`/`predicted: wait` pattern named in the
  spec.
- Below that, the conversation text is **turn-separated**, one alien-language line
  per turn (six lines in the example observed).
- An **OBSERVER'S NOTE** block follows, in English, e.g.: *"They were standing at
  the edge of open water. Ground was uneven where they stood. Five of them, no
  clear arrangement. ... No gesture was repeated."*
- Below the note, **eight attribute chips** in a fixed order: `Actual answer`,
  `Predicted answer`, `Model was correct` (the three derived attributes — the
  right answer, what the model said, and whether they agreed), then five of the
  nine generated attributes — `Voices raised`, `Engaged in a task`, `Group size`,
  `Near water`, `Food present`. The other four generated attributes —
  `Resource stressed`, `Gestures repeated`, `Young present`, `Carrying a
  burden` — start **hidden** as of this phase: no chip, no search field, no
  matrix row or regression term, until a student commissions one from the
  Codings dialog. See `docs/testing-attribute-commissioning.md` for that
  mechanism; §4 below picks `resource_stressed` back up once it's
  commissioned.
- What is **absent**, correctly: there is no `FA Fit:` dropdown next to `Dataset:`
  (the alien dataset declares only one fit, `alien-fa-4`, so there is nothing to
  choose between); no star icons, no business name/location, and no `Reconstruction
  R²:` line — none of that exists in this dataset.
- The **Pathways** panel on the right lists only **Pathway 0 through Pathway 3**
  (`P0`–`P3`), fewer than Yelp's six.

**Bug to report:** a star rating, business name, `Reconstruction R²` line, or a
second FA-fit selector showing up anywhere in the alien view; or the attribute chips
appearing in a different order than `Actual answer`, `Predicted answer`, `Model was
correct`, then the five visible generated attributes; or a hidden attribute's chip
appearing before it has been commissioned.

## 3. Searching

Click the **`?`** (Search help) button next to the search box.

- **Fields**: `text` (Conversation text), `target_label`, `reconstruction_r2`,
  `pathway_0` through `pathway_3`, `has_word_scores`, `classification_label`,
  `classification_probability`, `pathway_prediction`, `pathway_prediction_label`,
  `pathway_prediction_matches`. Unlike Yelp's help dialog (which also lists `name`,
  `city`, `state`, `categories`), **no business fields appear at all** — the alien
  dataset has none.
- **Attributes**: `target`, `prediction`, `model_correct`, `voices_raised`,
  `engaged_in_task`, `group_size`, `near_water`, `food_present`. Four more attributes —
  `resource_stressed`, `gestures_repeated`, `young_present`, `carrying_burden` —
  exist in the data but start hidden: they don't appear in this list, and
  searching one of their keys matches nothing, until commissioned. See
  `docs/testing-attribute-commissioning.md`.

Try these searches (results header shown from the run used for this document):

| Query | Results |
|---|---|
| `voices_raised:1` | `280 of 800` |
| `group_size:>3` | `336 of 800` |
| `model_correct:0` | `148 of 800` |
| `pathway_prediction_matches:false` | `2 of 800` |

**The pathways agree with the model almost everywhere, and that is what to check.**
Type `pathway_prediction_matches:false` into the search box: this is the set of
conversations where what the four pathways add up to (`pathway_prediction`: the
importance fit's intercept plus each pathway score times its importance in `alien-fa-4`)
disagrees with what the model actually predicted. The generator fits that importance
and intercept to the model's own probabilities, so the sum is nearly the model's
log-odds, and the two should disagree only on a conversation the model itself is
unsure about. On the run used for this document that's **`2 of 800`**, and the
model gave both a probability within 0.002 of 50% (their badges read `49.9%` and
`50.0%`). Click into one of them — the pathway panel on the right shows a **Pathway
prediction** line with a signed total close to zero (`+0.02` or `-0.00`) and its
implied label (`approach`/`wait`), followed by a **Model said `<label>` —
disagrees** line. Click any conversation outside the search instead and that line
reads **agrees**. Yelp's fits ship no intercept, so there the two disagree more
often; `docs/pathway-prediction-target-analysis.md` covers what that disagreement
does and does not correlate with.

**Bug to report:** more than a handful of conversations matching
`pathway_prediction_matches:false` (the generator's `importance-explains-model`
check allows at most 5), or a disagreeing conversation whose badge is far from 50%.
Either would mean the importance no longer describes the model.

- Search `reconstruction_r2:<0.6`. Expected: **144 of 800** conversations, each with
  a Reconstruction R² below 60% in the item panel.

**`observation` is deliberately not searchable.** Typing `observation:water`
returns **`0 of 800`** — the field isn't recognized, so nothing matches. This is on
purpose: the generator's own self-check confirms *"all 800 notes attest all 9
attributes exactly once"* — every attribute is attested in the note by a fixed
phrase. If the note text were searchable, that would hand a later phase's exercise
(coding the notes by hand to recover the hidden attributes) to the searcher for
free. For the same reason, the results list never renders the note text — only the
`text` field's alien-language snippet.

**Bug to report:** `observation:` matching anything, or the results list ever
showing observer's-note text instead of the alien-language conversation text.

## 4. Finding the planted bias

This is the point of the alien dataset: the model is wrong far more often on
conversations where `resource_stressed` is true. The generator plants that bias in
the right answers the model is fitted to, through an unrecorded factor (hunger) that no
attribute records: hungry groups should be left to wait, and most hungry groups are
resource-stressed. The model can't see hunger, so it leans on what it can see, and
its errors pile up on the stressed groups. Here is how to find that by exploring,
without being told the number in advance.

**`resource_stressed` starts hidden as of this phase** (§2, and
`docs/testing-attribute-commissioning.md`), so this section can't be followed from
a bare `#dataset=alien` link. Open
`explorer.html#dataset=alien&coded=resource_stressed` instead — that pre-commissions
just this one attribute, which restores it as a chip, a search field, and a
matrix row/regression term, while leaving the other three hidden attributes
(`gestures_repeated`, `young_present`, `carrying_burden`) hidden.

Clear the search box and click **Correlations**.

- The header reads **`Correlations over 800 of 800 conversations`**.
- Look along the **Model was correct** row. Against the other visible attributes
  it's weak: `Voices raised` 0.04, `Engaged in a task` -0.05, `Group size` 0.02,
  `Near water` 0.01, `Food present` -0.05, and `Predicted answer` 0.04. (The three
  still-hidden decoys — `Gestures repeated`, `Young present`, `Carrying a burden`
  — aren't in the matrix at all right now; the Known rough edges of
  `docs/testing-attribute-commissioning.md` give them once commissioned, and they
  read the same kind of near-zero.) Two values stand out from that noise floor:
  `Actual answer` at **0.14**, and — the largest of any attribute — **`Resource
  stressed` at -0.28**. The first is arithmetic rather than discovery: `Model was
  correct` is *defined* as whether `Predicted answer` and `Actual answer` agree, so
  it cannot be independent of either, and all it says is that the model is right
  more often when the right answer is `approach`. It tells you nothing about the
  conversations themselves. `Resource stressed` is the one that does. Against the
  pathways, `P3` also stands out at **-0.20**, ahead of `P0`, `P1` and `P2`
  (-0.03, 0.01, 0.10).

Click the **Model was correct × Resource stressed** cell.

- Hovering it first shows the full-precision tooltip: **`Model was correct x
  Resource stressed: r = -0.2782, n = 800`**.
- The drill-down reads **`Model was correct × Resource stressed · r = -0.278 · n =
  800`**, with two histogram rows: `no` (**n = 148, mean 0.57**) and `yes` (**n =
  652, mean 0.24**), and **`Means differ by 0.74σ`** below.

Read that directly: among the 148 conversations the model got wrong (`Model was
correct = no`), the mean of `Resource stressed` is 0.57 — more than half of the
model's errors are on resource-stressed conversations, though those are only 30% of
all conversations (`resource_stressed:1` is `240 of 800`) — versus 0.24 among the
652 it got right.

Now filter the scope. Type `model_correct:0` into the search box.

- The header becomes **`Correlations over 148 of 800 conversations`**.
- The **Model was correct** row and column now read **`—`** everywhere (every
  remaining conversation has the same value, so it has zero variance — the same
  rule documented in `docs/testing-correlations-view.md` §3).
- The still-selected cell's summary line updates to **`Model was correct × Resource
  stressed · r undefined · n = 148`**, with a single remaining histogram row (`no`,
  n = 148, mean 0.57) — consistent with the unfiltered chart above.
- Scroll to the regression panel below (target `P0`): it now reads **`Dropped
  before fitting: Model was correct (constant)`** and **`Fitted on 148 of 148
  rows`**. The term table's top two rows are **`Voices raised`** (**β = 0.476,
  partial r = 0.587**) and **`Resource stressed`** (**β = 0.408, partial r =
  0.527**), well ahead of the rest. `Voices raised` on top is expected, since `P0`
  is the voices-raised pathway (the two correlate 0.65 in the matrix). `Resource
  stressed` is the surprise: across all 800 conversations it barely relates to `P0`
  (-0.03 in the matrix), but among the model's errors it is the second strongest
  predictor. (This regression fits on eight predictors: the nine attributes
  currently visible — the eight default ones plus the just-commissioned
  `resource_stressed` — minus `Predicted answer`, which is never offered as a
  predictor on either dataset, so its missing checkbox is not a bug; see
  `docs/testing-fields-view.md`'s Known rough edges. That is short of the twelve
  attributes the dataset has in total. Commissioning the remaining three decoys
  too adds them as three more terms, each modest (magnitudes 0.01–0.11), and
  settles `Resource stressed` at **β = 0.404, partial r = 0.530**, without
  changing the top two rows.)

As a cross-check with plain counts rather than the matrix: `model_correct:0 AND
resource_stressed:1` returns **`84 of 800`**. Since `model_correct:0` alone is `148
of 800`, that's **84 / 148 ≈ 56.8%** of the model's errors landing on
resource-stressed conversations — matching the 0.57 mean read off the histogram
(and the generator's own summary line, `share of errors on the group    56.8%`).

Everything above was walked through with `resource_stressed` **commissioned via
the URL**, as an open shortcut to confirm the bias is really there. The intended
route — finding this same bias starting from nothing visible, by reading the
observer's notes and choosing to commission `resource_stressed` rather than being
handed it in the address bar — is the whole subject of
`docs/testing-attribute-commissioning.md` §7.

**Bug to report:** if `Model was correct × Resource stressed` were near zero, or
some other attribute (not `Resource stressed`) showed the strongest relationship to
`Model was correct`, the planted bias would have failed to land in this run and
should be reported. What was actually observed — r = -0.2782, the largest of any
attribute's correlation with `Model was correct`, and ~56.8% of errors falling on
resource-stressed conversations, which are 30% of the data — matches the intended
plant.

## 5. Checking Yelp did not regress

Switch the `Dataset:` dropdown back to **Yelp Reviews**.

- The results header returns to **`6427 of 6427`**.
- The `FA Fit:` dropdown reappears, reading **`train-fa-6`**.
- The search box placeholder reverts to `stars:5 AND pathway_0:>0.8`.
- The address bar drops `dataset=` entirely (it read `explorer.html#fit=train-fa-6`
  in this run) — switching *to* the default dataset removes the parameter just as
  loading a bare URL does.

Click a review (e.g. the first one, "Awesome New York style pizza...").

- **Star ratings are back**: five filled stars, plus `positive`/`train` tags.
- **Business identity is back**: `Benny Pennello's · Charlotte, NC`, categories
  `Fast Food, Pizza, Italian, Restaurants`, and a business-rating star row (4 of 5
  stars).
- **`Reconstruction R²: 0.8916`** is shown.
- Chips read `Review rating 5`, `Business rating 4.00`, `Actual sentiment` (yes),
  `Synthetic review no` — four, not six, because this particular review was never
  scored by the model, so `Predicted sentiment` and `Model was correct` have no
  value for it and no chip is drawn.
- Open Search help again: the business fields (`name`, `city`, `state`,
  `categories`, `reconstruction_r2`) are back, alongside `review_stars`, `stars`,
  `target`, `prediction`, `model_correct`, `is_synthetic`.
- Switch to Correlations: the header reads **`Correlations over 6427 of 6427
  reviews`**, and the default `P0` fit still reports **`R² = 0.873 · 13%
  unexplained`**, matching `docs/testing-correlations-view.md`.

**Bug to report:** any of the above staying missing or wrong after switching back
from the alien dataset — that would mean dataset switching is leaking state between
datasets rather than cleanly resetting it.

## 6. The three-pathway dataset

Open `explorer.html#dataset=alien3&coded=resource_stressed` (as in §4,
`resource_stressed` starts hidden, so this pre-commissions it via the URL). The
`Dataset:` dropdown reads **Alien Conversations (3 pathways)**, and the address
bar settles on `explorer.html#dataset=alien3&fit=alien-fa-3&coded=resource_stressed`.
The results header reads **`800 of 800`**. Open Search help: the **Fields**
section offers `pathway_0 through pathway_2` — one fewer than the four-pathway
dataset's `pathway_0 through pathway_3` — alongside the same `pathway_prediction`,
`pathway_prediction_label`, and `pathway_prediction_matches` fields as §3. Searching
`pathway_prediction_matches:false` here returns **`1 of 800`**, a conversation the
model gave a probability within 0.001 of 50% (its badge reads `50.0%`). As in §3,
the pathways should agree with the model everywhere but on a few such borderline
conversations.

This dataset's pathway assignments differ from the four-pathway one: `group_size`
is a decoy here (no pathway) instead of P2, and the bias attribute
`resource_stressed` sits on **P2** instead of P3.

Click **Correlations**.

- The header reads **`Correlations over 800 of 800 conversations`**.
- Along the **Model was correct** row, the visible attributes read weak, as in
  §4: `Voices raised` 0.01, `Engaged in a task` -0.02, `Group size` 0.01, `Near
  water` 0.02, `Food present` -0.03, `Predicted answer` 0.04. `Actual answer`
  (0.13) is arithmetic, same reasoning as §4. **`Resource stressed`** is again the
  standout at **-0.30** — the largest of any attribute. Against the pathways,
  **`P2`** stands out at **-0.19**, while `P0` (-0.07) and `P1` (0.02) sit near
  zero — the bias lands on P2 here, not P3.

Click the **Model was correct × Resource stressed** cell.

- Hovering it shows the full-precision tooltip: **`Model was correct x
  Resource stressed: r = -0.3034, n = 800`**.
- The drill-down reads **`Model was correct × Resource stressed · r = -0.303 ·
  n = 800`**, with two histogram rows: `no` (**n = 149, mean 0.59**) and `yes`
  (**n = 651, mean 0.23**), and **`Means differ by 0.82σ`** below.

As a cross-check: `model_correct:0` alone returns **`149 of 800`**, and
`model_correct:0 AND resource_stressed:1` returns **`88 of 800`** — **88 / 149 ≈
59.1%** of the model's errors landing on resource-stressed conversations,
matching the 0.59 mean read off the histogram (and the captured run's own
summary line, `share of errors on the group    59.1%`).

With `model_correct:0` still in the search box, scroll to the regression panel
(target `P0`, same default as §4): it reads **`Dropped before fitting: Model
was correct (constant)`**, **`Fitted on 149 of 149 rows`**, and **`R² = 0.683 ·
32% unexplained`**. As in §4, the term table's top two rows are **`Voices
raised`** (**β = 0.513, partial r = 0.614**) and **`Resource stressed`** (**β =
0.347, partial r = 0.487**), well ahead of the rest; `Resource stressed` is a
little weaker here than in the four-pathway dataset (β = 0.408 / partial r =
0.527, §4).

**Bug to report:** the same failure modes as §4, on this dataset — a near-zero
`Model was correct × Resource stressed` correlation, some attribute other than
`Resource stressed` showing the strongest relationship to `Model was correct`,
the bias landing on a pathway other than P2, or the dropdown/address/search-help
not reflecting the three-pathway shape described above. What was actually
observed — r = -0.3034, the bias on P2 rather than P3, and 59.1% of errors on
resource-stressed conversations — matches the intended plant.

## 7. What is not here yet

- **Attribute hiding and commissioned coding are covered in
  `docs/testing-attribute-commissioning.md`, not here.** Four attributes,
  including `resource_stressed`, start hidden as of this phase and must be
  commissioned from the Codings dialog before they appear on any surface (§2,
  §4 above); that document walks the full mechanism (all five surfaces, the
  `#coded=` URL state, Reset) and the intended discovery route that reaches
  `resource_stressed` from the observer's notes rather than a hand-typed URL —
  the same notes this document's §3 already establishes are not searchable, on
  purpose, so that route isn't shortcut-able.
- **Tuning for the classroom.** The generator's own self-check only guarantees a
  floor, not a final value: *"PASS bias-is-detectable corr(model_correct,
  resource_stressed) = -0.2782 (must be at most -0.2). Above it the bias is too
  weak to find, or the model errs less on the group."* The unrecorded factor's values are tuned so the check passes
  at every unrecorded-factor seed tried (see `docs/testing-alien-generator.md`), but
  the strength has not been chosen for a particular student experience.
- **Heatmap support.** The alien generator now emits 14-neuron activation files, and
  `heatmap.html#dataset=alien` shows them — see
  [testing-alien-heatmap.md](testing-alien-heatmap.md).
- **Template-written notes.** The Observer's Note text is assembled from a fixed
  pool of template sentences per attribute, not freely generated — confirmed by the
  same self-check line quoted in §3 (*"all 800 notes attest all 9 attributes
  exactly once"*).

---

## Known rough edges — already known, no need to report

- **The notes are visibly templated and repetitive across the 800 items.** The same
  handful of sentence patterns recur; this is a side effect of the fixed-phrase
  template approach described in §3 and §7, not a bug.
- **Results-list snippets are alien words**, and therefore much harder to scan than
  Yelp's English review snippets — this is deliberate; the language is invented and
  isn't meant to be skimmed for meaning.
- **The correlation strengths are not chosen for a particular pedagogical
  strength** — see §7. The bias correlations (-0.2782 and -0.3034) and the other
  matrix values come from the shipped seeds, and change if the generator's values
  or seeds change.
