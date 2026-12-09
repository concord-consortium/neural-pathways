# Lab network view: design

NPW-79. Stacked on `NPW-78-train-model` (PR #61), since it draws NPW-78's trained dataset.

## Why

The datasets come from networks of very different shapes. Yelp's pathways come from a DistilBERT
classifier's 768-value CLS embedding plus its classification head's two layers of 6. The trained
alien model is 30 words → 14 neurons → 2 outputs. The constructed alien model is 30 → 10 → 8 → 6 →
2. These differences matter when we decide which network the activity should draw (NPW-70). Today
you can't see any of them in the Lab. This view draws each dataset's network so they can be
compared side by side and shown to the team.

## Goals

- A Network view in the Lab draws the network of whichever dataset is selected.
- Each dataset's published data describes its own layers. The view has no code for any particular
  dataset: it draws what the description says.
- The view shows which layers' neurons the dataset records as activations, the neurons the pathways
  are fitted on. That's one of the main differences between the datasets.
- Neurons are grouped visibly where a model has parts, like Yelp's DistilBERT and Classifier.

## Non-goals

- Clickable or focusable neurons, tooltips, or selection. The production diagram has these and
  this view doesn't need them.
- Coloring neurons by one message's activations, or animating a forward pass.
- Drawing DistilBERT's internals (its transformer layers and attention). It's shown as one group
  whose only drawn layer is the CLS embedding.
- Changing the production diagram in `src/core/network-diagram/`.

## Anti-goals

- A per-dataset `if` in the renderer. If a dataset needs something drawn differently, the
  description should grow a field instead.
- Changing any published data other than adding the description. Republished data must match the
  previous version everywhere else.

## The description: `metadata.layers`

A new optional field on the index metadata (`S3Index.metadata` in `src/core/types/s3-data.ts`):

```ts
/** One layer of the model behind a dataset, for drawing its shape. */
export interface ModelLayer {
  /** Shown under the layer, e.g. "CLS embedding", "Input words". */
  name: string;
  /** How many neurons the layer has. */
  size: number;
  /** The part of the model the layer belongs to, e.g. "DistilBERT". Neighboring layers with the
   *  same group are boxed together under that label. */
  group?: string;
  /** Where this layer's neurons start in each item's activation vector, when the dataset records
   *  them. Absent for a layer whose values aren't recorded. */
  activation_offset?: number;
}

metadata.layers?: ModelLayer[];   // input to output
```

Field names follow the index's existing snake_case (`fa_fits`, `review_sets`). It's named
`layers`, not folded into `metadata.network`, because Yelp has layers but no weights.

### What each dataset writes

| Dataset | `layers` (input → output) |
|---|---|
| `yelp` | CLS embedding 768 (DistilBERT, offset 0) → Hidden 1, 6 (Classifier, offset 768) → Hidden 2, 6 (Classifier, offset 774) → Output 2 (Classifier) |
| `alien3-trained` | Input words 30 → Encoder 14 (offset 0) → Output 2 |
| `alien3` (constructed) | Input words 30 → Embedding 10 → Hidden 1, 8 (offset 0) → Hidden 2, 6 (offset 8) → Output 2 |
| `alien` (four-pathway) | one layer: Constructed neurons, its activation count (offset 0) |

For the constructed alien3, the 8 and 6 units track the 14 authored activations in order (see the
comment on `network` in `generator/alien-config.ts`), so the offsets mark which recorded values each
layer approximates. The four-pathway set has no model, only constructed neurons, and its one-layer
picture shows that.

Yelp has no input layer in the description: DistilBERT reads a sequence of tokens, not a fixed set
of neurons.

### Checks

- Where a dataset also has `metadata.network`, its layer sizes must match the description's sizes:
  the vocabulary's length, then each weight layer's row count. The alien generators' checks enforce
  this.
- The layers with offsets must cover the activation vector: in list order, with whole-number
  offsets, the offsets plus sizes run over 0 … neuron count − 1 with no gaps or overlaps. The
  generators check this for the alien sets, with `layerProblems` in `generator/alien/layers.ts`,
  which both use. For Yelp, the NNmaker script asserts it before writing.

## Publishing

- **Constructed alien sets** (`alien`, `alien3`): the generator writes `layers`. These are
  regenerated locally, so nothing is uploaded.
- **Trained alien set:** the generator writes `layers`. Publish as `v2` with the existing
  `--upload` command, and point `alien3TrainedDataset.baseUrl` at `v2`. `v1` stays as it is. After
  the rebase onto NPW-78's standardized pathway scores, the trained set was rebuilt and written over
  the first `v2` by hand, since `--upload` refuses an existing version. No merged code read that
  `v2`. The forward-pass fixture moved to `alien3-trained-v2.json` with it.
- **Yelp:** in the NNmaker fork (`~/Development/NNmaker`, `browser-data/generate_s3_data.py`),
  `write_index` adds `layers`. The script loads one flat 780-wide `hidden` array per split, so the
  split into CLS 768, Hidden 1 6 and Hidden 2 6 (the order `NNmodels/code/
  distilbert_trained_classifier.py` concatenates them in), plus the 2 outputs, is written into the
  script by hand. It asserts that the sizes with offsets add up to the array's width. Publish to
  `neural-pathways/data/v2/`, not over `v1`, so deployed builds keep reading what they were built
  with. Change `PREFIX` in `upload_s3_data.sh` to `v2`. Before
  uploading, compare the new `s3-dist` with the published `v1`. Every file other than `index.json`
  must be identical, and `index.json` must differ only by `metadata.layers`. If regeneration
  changes anything else, patch `layers` into a copy of the `v1` index instead of regenerating.
  Then point `yelpDataset.baseUrl` at `v2`.
- NNmaker's `browser-data/s3-data-format.md` and this repo's copy in `docs/data/` get the new
  field, along with `doc/datasets.md`.
- **Order and who uploads.** Build and test the view against locally generated data first: the
  alien generators' output and NNmaker's local `s3-dist`. Uploads come last. A version that merged
  code reads is never replaced, so each upload waits for a go-ahead in the session from the
  engineer whose AWS login runs it. The `baseUrl` changes to `v2` are committed only after their
  upload succeeds. The NNmaker changes go through a PR on its fork (concord-consortium/NNmaker#4),
  for the record, merged once this work has been tested and reviewed.

## The view

A fourth Explorer mode, Network, beside Explore, Correlations and Fields (`ViewMode` in
`src/lab/explorer/types/explorer-data.ts`). It uses the Explorer's dataset selector and keeps
`view=network` in the hash like the other modes. The view is in `src/lab/explorer/components/` and
its layout in `src/lab/explorer/utils/network-layout.ts` (Lab code: unreviewed, but tested like the
rest of the Explorer).

```
 ┌ DistilBERT ─────────────┐ ┌ Classifier ───────────────────┐
 │  ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙  │ │                               │
 │  ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙  │═│══  ●  ════  ●  ════  ●       │
 │  ∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙∙  │ │    ●        ●        ●       │
 │   … 768 dots in a grid    │ │    ● ×6     ● ×6              │
 └──────────────────────────┘ └───────────────────────────────┘
      CLS embedding 768           Hidden 1 6   Hidden 2 6  Output 2
      ▔▔ activations 0–767 ▔▔     ▔ 768–773 ▔  ▔ 774–779 ▔
```

- **Columns**, one per layer, left to right, with the layer's name and size under it.
- **Big layers wrap into a grid.** A layer of more than 30 neurons (`GRID_THRESHOLD`) is drawn as a
  block of small dots, about square. Smaller layers are a single column of full-size circles.
- **Groups:** neighboring layers with the same `group` are boxed together with the group's name on
  top.
- **Recorded activations:** layers with an `activation_offset` get a marker, with the index range
  they occupy (e.g. "activations 768–773", or "activation 5" for one neuron). Layers without one
  are drawn hollow. This is the difference the view is mainly for, so it shows at a glance.
- **Connections:** when the dataset has a `metadata.network` that fits the description
  (`weightsFit`), each edge shows its weight alone (decided by Claude): the production diagram's
  sign color (`signColor` in `src/core/colors.ts`), and a width band of |weight| against cut points
  taken from that gap's own weights, using the production banding rule (`terciles` and
  `magnitudeBand` in `src/core/network/network-scales.ts`, which the Lab may import). No forward
  pass over the items, since the view is about shape, not about any message. The production scales
  themselves aren't reused: they band |activation| and |activation × weight| from forward passes,
  and they have no
  cut points for the input gap. Otherwise neighboring columns are joined by a plain gray
  connection block, meaning "fully connected, weights not drawn". A gap from or into a gridded
  layer is also a connection block, since thousands of lines would be noise.
- **No description:** a dataset without `metadata.layers`, or with an empty list, shows "This
  dataset doesn't describe its network."
- **Size and zoom** (`docs/accessibility.md`): the drawing is SVG at full size. Labels are never
  scaled to fit. When it's wider than the panel, it scrolls sideways in its own scroller, which the
  keyboard can reach (`useKeyboardScrollable` from core).
- **Contrast:** the hollow neurons', connection blocks' and group boxes' outlines are at least 3:1
  against the panel and the group fill (WCAG 1.4.11). Forced colors leave SVG fills and strokes as
  they are, so the text, neurons, boxes and blocks take the theme's colors. The edges keep their
  sign colors, as in the production diagram, drawn at full opacity.

## Approaches considered

1. **The description in each dataset's published data** (chosen). The data describes itself, and
   the view and any later tool read it the same way. It costs a republish of Yelp and the trained
   set. The NNmaker fork is the team's own (concord-consortium/NNmaker), so republishing is quick.
2. **The description in the Lab's dataset config.** No republishing, but the description would live
   apart from the data it describes.
3. **Both**, with the config as a fallback. More moving parts than four datasets need.

## Calls left to the builder

- The grid's exact dot size, spacing and column widths, within the rules above.
- Connection block styling, and how a group box is drawn.
- Whether the type and the checks are worth a small shared helper (e.g. a function that validates
  `layers` against `network` and the activation count) used by both generators. Built as
  `layerProblems`.
