# Datasets

The code works with four datasets. They share one file format (see
[docs/data/s3-data-format.md](../docs/data/s3-data-format.md)), which is why code written for
one of them often mentions the others.

## How we got here

The research tools, the heatmap and the explorer, were built first, on real Yelp reviews
classified as positive or negative by a DistilBERT model. Factor analysis over the model's
neuron activations found pathways that explained most of the variance, but most of those pathways
could not be given a meaning ([docs/data/neural-pathways-review.md](../docs/data/neural-pathways-review.md)).
That is a fine research result but a poor lesson: a student who follows the method finds nothing.
So we built a generator that authors a dataset of alien-language conversations whose pathways are
planted on purpose, first with four pathways, then a three-pathway variant to see how few the
lesson can run on. The student lesson uses the three-pathway dataset.

## Catalog

| id | What it is | Where the data comes from | Items | Neurons | Pathways (fit) | Used by |
|---|---|---|---|---|---|---|
| `yelp` | Real Yelp restaurant reviews, labeled positive or negative, plus 432 GPT-written reviews | Built by the [NNMaker](https://github.com/concord-consortium/NNMaker) pipeline and published to S3 (`models-resources/neural-pathways/data/v2/`) | 6,427 reviews | 780 | 6 (`train-fa-6`), 7 (`test-fa-7`), 6 (`dev-fa-6`) | Lab tools (their default) |
| `alien` | Generated conversations in an invented language, each with an observer's English notes. The model's predictions, the attributes and the activations are generated too. | `npm run generate:alien`, written to `dist/alien-data/` | 800 conversations | 14 | 4 (`alien-fa-4`) | Lab tools |
| `alien3` | The same generator with three planted pathways | `npm run generate:alien`, written to `dist/alien-data-3/` | 800 conversations | 14 | 3 (`alien-fa-3`) | The student lesson, and the lab tools |
| `alien3-trained` | The same conversations, but the neurons, predictions and pathways come from a model trained on the conversations' words ([docs/alien-trained-model.md](../docs/alien-trained-model.md)) | `npm run generate:alien-trained -- --upload vN`, which writes it to `data/alien-data-3-trained/` (ignored by git) and publishes it to S3 as version `vN` (`models-resources/neural-pathways/data/alien-3-trained/vN/`); `baseUrl` names the version the lab reads | 800 conversations | 14 | 3 (`alien-fa-3-trained`) | The lab tools |

Each dataset's index describes the layers behind its activations in `metadata.layers`, which the
Lab Explorer's Network view draws.

None of the alien datasets is committed. `npm start` and `npm run build` generate the constructed
ones (`alien` and `alien3`), and a deploy publishes them at each build's root (see
[src/core/data-url.ts](../src/core/data-url.ts)). The trained one takes about two minutes to
generate, so the build doesn't run its generator. It is published to S3 like the Yelp data, and the
app reads it from there.

## Data versions

The two datasets on S3, `yelp` and `alien3-trained`, are versioned. Each version is its own folder,
`data/vN/` for Yelp and `data/alien-3-trained/vN/` for the trained set, and each dataset's `baseUrl`
names the version the lab reads. A published version is never overwritten: deployed releases and
branch builds keep reading the version they were built with, so a regenerated dataset goes to the
next unused version, and the `baseUrl` change ships with the code change that needed it.

The two are numbered independently. Both are at `v2` now, which in each case is `v1` with
`metadata.layers` added. Yelp is published from NNmaker with `browser-data/upload_s3_data.sh vN`, and
the trained set with `npm run generate:alien-trained -- --upload vN`. Both refuse a version that
already exists. The constructed `alien` and `alien3` aren't versioned, since each build generates
and deploys its own.

## Where each one is defined

- `yelp`: [src/lab/shared/datasets/yelp-dataset.ts](../src/lab/shared/datasets/yelp-dataset.ts)
- `alien`: [src/lab/shared/datasets/alien-dataset.ts](../src/lab/shared/datasets/alien-dataset.ts),
  built with the core alien factory
- `alien3`: [src/core/datasets/alien3-dataset.ts](../src/core/datasets/alien3-dataset.ts). The lab
  version adds the explorer's search help.
- `alien3-trained`: [src/lab/shared/datasets/alien-dataset.ts](../src/lab/shared/datasets/alien-dataset.ts),
  as `alien3TrainedDataset`
- Generator configs: [generator/alien-config.ts](../generator/alien-config.ts) for the constructed alien datasets,
  [generator/alien-trained/config.ts](../generator/alien-trained/config.ts) for `alien3-trained`

## Further reading

- Yelp review sets and annotations: [docs/data/review-datasets.md](../docs/data/review-datasets.md)
- Why the alien dataset exists and what it plants:
  [docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md](../docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md)
- The three-pathway variant:
  [docs/superpowers/specs/2026-08-07-three-pathway-alien-dataset-design.md](../docs/superpowers/specs/2026-08-07-three-pathway-alien-dataset-design.md)
- How the trained dataset is made: [docs/alien-trained-model.md](../docs/alien-trained-model.md)
- How the alien activations are built: [docs/alien-activations.md](../docs/alien-activations.md)
