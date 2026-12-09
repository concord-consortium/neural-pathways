# The trained alien model

The lab has two three-pathway alien datasets. The constructed one, `alien3`, is built from
authored pathways: its pathway scores, neuron activations and model are made to fit together, as
[alien-dataset-realism.md](alien-dataset-realism.md) describes. The trained one, `alien3-trained`,
comes from a real model trained on the same conversations. Its pathways are
found afterward, by factor analysis on that model's neurons, the way NNMaker finds them in a real
model. The lab lists it as "Alien Conversations (trained model)".

The trained dataset sits beside the constructed one and doesn't replace it. The activity still
reads the constructed dataset, and no student view draws the trained model's network yet; the Lab
Explorer's Network view draws its shape. This document explains how the trained model is built and
why, what it gives, and how to regenerate it. Its generator is in `generator/alien-trained/`, and
its output is published to S3 under `models-resources/neural-pathways/data/alien-3-trained/`, one
folder per version. The `baseUrl` of `alien3TrainedDataset` names the version the lab reads.

## How it differs from the constructed dataset

The trained generator keeps the constructed config's seed, so both datasets have the same 800
conversations with the same ids, which makes them easy to compare side by side. Their attributes,
right answers and hunger are built the same way, from slightly different pathway scores (see "Word
shares and averaged pathway scores" below). In both, the right answer depends on P0 and on hunger,
which nobody recorded.

| | Constructed | Trained |
|---|---|---|
| Model | a logistic regression on the three authored pathway scores | 30 word inputs → 14 neurons → a logistic regression on the neurons |
| Model accuracy | 81% | 82% |
| Errors, stressed vs other groups | 37% vs 11% | 32% vs 12% |
| Neuron activations | built from the pathways plus noise | the trained model's own neurons |
| Variance the three pathways explain | 0.90, set by hand | 0.26, measured |
| Conversations where importance and the model disagree | 1 of 800 | 56 of 800 |
| Word contributions | each word on one pathway, the same in every message | every word on every pathway, varying by message |

The error pattern, the bias and the way students find it all hold in the trained dataset. The
differences are in how well the pathways summarize the model: less well than in the constructed
dataset, for the reasons below.

## The model

- **Input:** the 30 vocabulary words, each as its share of the conversation: the word's count
  divided by the number of vocabulary words in the conversation. Each share is standardized across
  the 800 conversations.
- **Encoder:** 14 neurons, each a tanh of a weighted sum of the 30 inputs. Fourteen is the number of
  neurons the activity's designs show. These are the neurons factor analysis reads, and their
  outputs are the dataset's activations.
- **Classifier:** a logistic regression of the right answer on the 14 neurons, with the same
  regularization as the constructed model (a penalty on large weights, which keeps a model from
  fitting each example too closely). Its predictions are the dataset's `classification`, and
  its probabilities are `classification_probability`.

The dataset records this model in `metadata.network`, in the app's network format, as
30 → 14 → 2. The network's `input` is `"shares"`, so the app divides each word count by the
number of vocabulary words in the message before the first layer. The input standardization is
folded into the first layer's weights and biases, which is exact. The second layer writes the
classifier as two outputs, wait and approach, at minus and plus half the classifier's log-odds, so
the larger one is the classifier's prediction. The app can run the network and get every
conversation's `classification` back.

## Training in two stages

The model is trained on the conversations' words against the right answers, but in two stages:

1. **The encoder learns to reproduce the conversation.** It is trained as an autoencoder: a decoder,
   used only during training, tries to rebuild the 30 standardized word shares from the 14 neurons.
   The encoder never sees the right answers. To rebuild the words well through 14 neurons, the
   neurons have to carry the main patterns in which words go together, and those patterns are the
   pathways.
2. **The classifier learns the right answers.** A logistic regression is fitted to the right answers
   from the 14 neurons. It sees only the neurons, not the words.

No weight is set by hand, and the pathway scores never reach the model. They are used only to build
the world (the attributes, the right answers and hunger) and to check the result. A model built
from the pathway scores would make finding pathways in it prove nothing.

Training uses Adam, a standard way to step weights downhill, for 1500 epochs (passes over all 800
conversations), with a learning rate of 0.01 and a small L2 penalty (0.001) on large weights.
Everything random in training comes from one generator seeded by the encoder seed, so rerunning
the generator gives the same model. `generator/alien-trained/config.ts` holds these settings.

## Why an autoencoder

The simpler design is a classifier trained end to end: words → 14 tanh neurons → right answer, all
trained together against the right answers. It was tried, and it doesn't work here:

- With little regularization, it memorizes the right answers and gets 99–100% of the training
  conversations right. It doesn't work out hunger: hunger is drawn at random, and the words only
  hint at it through stress. But each conversation's mix of words is unique, so the network can
  fit each conversation's answer separately, with hunger's effect included. A model that gets
  every answer right has no bias left to find, and it wouldn't do as well on new conversations.
- With regularization chosen on held-out conversations, it gets 93% right. Its neurons then carry
  only P0 and the bias pathway P2, because only those help predict the right answer, and P1 is
  lost. Adding the attributes as extra outputs didn't bring P1 back.

The autoencoder's neurons have to describe the whole conversation, not only what predicts the right
answer, so all three pathways are in them. The classifier on top then makes the same kind of
mistakes the constructed model makes, for the same reason: it can't see hunger, so it leans on what
goes along with it.

## Word shares and averaged pathway scores

The model reads word shares, not word counts, so a conversation's length can't reach the neurons.

The world is built the same way as the constructed dataset's, with one change: a conversation's
authored pathway score is the average weight per word, not the sum. With summed scores, the
authored pathways partly measure how long a conversation is, and nothing in the neurons could match
that. The averaged scores correlate 0.95 with the summed ones. The attributes, the right answers and
hunger are then solved from the averaged scores with the same code as the constructed dataset.

The shared conversation code takes a `pathwayScore` option, `"sum"` or `"average"`. The constructed
configs leave it unset, which means the sum.

## Dropout

During training only, each neuron is switched off at random half the time, and the others are
scaled up to make up for it. This is called dropout. A neuron that alone carries some piece of
information would lose it half the time, so training spreads the most useful information, the
pathways, across several neurons. Neurons that carry the same pathway then rise and fall together,
and that is what factor analysis measures.

In testing, dropout raised the variance the three pathways explain from 0.16 to about 0.26.
Accuracy, the bias pattern and how well the pathways come back were essentially unchanged. After
training, every neuron is always on and nothing is random.

## Finding the pathways

Factor analysis with three factors runs on the 14 neurons, standardized. All 14 go in, with no
weighting. They are one layer, each computed straight from the words, so none is a function of the
others. That independence is what factor analysis assumes, as
[factor-analysis-dependent-neurons.md](factor-analysis-dependent-neurons.md) explains. The decoder
and the classifier's outputs are not neurons in this sense and stay out.

No rotation is applied to the factors. Varimax, the standard rotation toward "simple structure"
(each neuron loading on as few factors as possible), was tried on the same 20 encoder seeds and
made the pathways come back worse: no seed reached 0.94 on every pathway, and seed 2 fell to
0.88 / 0.90 / 0.86. With dropout spreading each pathway across several neurons, the neurons don't
each lean on one pathway, so simple structure doesn't point at the authored pathways.

Factor analysis gives its factors in no meaningful order or sign. The generator puts them in the
authored order and sets each one's sign so its scores correlate positively with the authored
pathway it matches. This only labels the factors, so the attribute definitions and the notes keep
their meaning.

The dataset's `pathway_scores` are these factor scores standardized: each pathway's scores are
divided by their standard deviation across the 800 conversations, 0.81, 0.80 and 0.74, so that like
the constructed dataset's they average 0 with a standard deviation of 1. Factor analysis shrinks its
scores toward 0, and pathway importance (below) is fitted per standard deviation, so the lab
explorer's prediction from importance is the fit's own only on standardized scores. The loadings are
multiplied by the same standard deviations, so score × loading, which the heatmap uses to rebuild
the neurons, is still factor analysis's own, and so is `reconstruction_r2`. The explained variance
is factor analysis's too, so unlike in the constructed datasets, it isn't the loadings' summed
squares over 14.

With the shipped encoder seed, the trained pathways correlate with the authored ones at 0.967 (P0),
0.969 (P1) and 0.977 (P2). The attributes correlate with their trained pathways at 0.629
(`voices_raised`, P0), 0.329 (`engaged_in_task`, P1) and 0.657 (`resource_stressed`, P2), so
students can still find the bias by correlating attributes with the pathways.

## Explained variance, and why it is low

The three pathways explain 0.256 of the neurons' variance: 0.098, 0.094 and 0.064. The constructed
dataset was given 0.90, as the Yelp fits have.

This is mostly the conversations, not the model. Factor analysis on the 30 word inputs themselves
finds that three pathways explain only about 21% of them. Most of the difference between
conversations is chance: which of 30 words a conversation of 12 to 40 words happened to draw. The
neurons can't hold more of a pattern than the words carry.

Adding pathways doesn't help. On the trained neurons, explained variance levels off at about 0.30
whatever the number of pathways. Beyond three, each extra pathway follows two or three random words
and breaks the authored pathways apart. NNMaker's rule, add pathways until they explain 90%, would
never stop here. So the trained dataset uses three pathways and reports the explained variance as
measured. The lab explorer shows it beside each pathway.

Longer conversations raised the word inputs' explained variance to 54% in one trial, but the
neurons' only to 0.32. Whether anything can raise it much in a world of 30 invented words is still
open.

## Importance disagrees more often

Pathway importance is a logistic fit of the model's probabilities on the three pathway scores, the
same fit the constructed dataset uses. The lab explorer adds up each score times its importance,
plus the fit's intercept, to predict from the pathways alone.

In the constructed dataset the model is itself a fit on the three pathways, so importance recovers
nearly its exact weights and disagrees with it on 1 conversation. The trained model reads 14
neurons, which carry more than the three pathways, so importance is a summary of it. It agrees with
the model on 93.0% of conversations and disagrees on 56 of the 800.

That is the honest relation between a model and its pathways, and it is not tuned away. Teaching
that the pathways always explain the model would teach a misconception. The
`importance-explains-model` check holds agreement at 91% or more, a little below the measured value.

## Word contributions

The trained pathway scores aren't a sum over words, so a word's contribution has to be measured.
The generator uses permutation SHAP over each conversation's word tokens. A token is one
occurrence of a word in the conversation, as the lab shows it; the model reads the word shares
those tokens add up to.

- The value of a set of tokens is the pathway scores of a conversation made of only those tokens,
  run through the encoder and the factor scores.
- The value of no tokens at all is the `base_values`.
- Starting from no tokens, the tokens are added back one at a time in a random sequence, which has
  nothing to do with their order in the message, and each is credited with the change in value it
  makes. A token's score is its average credit over many orderings.

In every ordering the credits add up exactly to the full score minus the base, so the
`shap-additivity` check holds whatever the number of orderings. `[CLS]` and `[SEP]` score zero.
Every word scores on every pathway, and a word's score varies from message to message.

This follows how the Yelp dataset's word scores were made. They came from the SHAP library, which
hides a word by putting DistilBERT's mask token in its place. That token is one DistilBERT learned
in training to stand for a word it can't see. The library then averages each word's effect over
many sets of hidden and shown words (see [SHAP in terminology.md](data/terminology.md#shap)). The
trained encoder has no mask token, and it doesn't need one. It reads only word shares, not a
sequence of tokens, so a hidden word is left out of the counts, and the shares are taken over the
words that remain. That does the job the mask token does for DistilBERT: the model treats the word
as absent. Which sets of words get tried differs: here they come from random orderings, and the
library picks its own.

The generator uses 1024 orderings. Fewer leave word scores noticeably dependent on the random
orderings. Measured on this model, at 128 orderings two runs with different SHAP seeds differ by a
median of 0.023 on word scores whose median size is 0.109, and some scores change sign. At 1024,
with copies of a word averaged as described below, the median difference is 0.006, the 95th
percentile is 0.026, and 2 of 60,933 scores change sign. Pairing each ordering with its reverse
didn't help. The cost is about two minutes per generator run.

A set of tokens' value depends only on how many of each word it holds, so exact Shapley values give
two copies of the same word in a conversation equal scores. Sampling doesn't, so after the orderings
are done each copy is given the average of its word's sampled scores. The credits still add up to
the full score minus the base, and in the lab every copy of a word in a conversation shows the same
shade.

## The encoder seed

Some encoder seeds let two pathways mix: factor analysis then finds two factors that are each a
blend of two authored pathways, and each matches them only at about 0.7 to 0.9. Seeds 1 to 20 were
tried. Only seeds 2 and 9 brought back every pathway at 0.94 or better. Most of the others mixed the
first two pathways, and a few missed the bar narrowly. Seed 2 has the higher minimum (0.967, against
0.947 for seed 9), so the config uses it.

## Checks

The trained generator runs the constructed generator's checks on its own output, with these
changes:

- `bias-pathway-agrees` and `decoys-are-decoys` run on the trained pathway scores.
  `pathways-are-orthogonal` runs on the authored averaged scores, which build the world, since
  factor-analysis scores are uncorrelated by construction.
- `model-learned-from-target`: refitting the classifier on the emitted neurons gives every
  classification back.
- `importance-explains-model`: a floor on agreement, described above, in place of the constructed
  dataset's limits on disagreements and on probability gaps.
- `fa-recovers-pathways`: factor analysis on the emitted neurons brings back each authored pathway as
  its own factor, with a correlation of 0.94 or more. There is no loading check, since nothing
  authored the loadings of these neurons.
- `attributes-follow-trained-pathways`: each attribute with a pathway correlates with its trained
  pathway in the same direction as its target, and `resource_stressed` at 0.55 or more.
- `network-is-the-model`: running the app's forward pass on the emitted network gives every
  `classification`, and its first layer gives the activations.
- `app-reads-the-files`: the same comparison on the files as written, read back from disk, for every
  conversation's classification, probability and activations, and the app's alien dataset loader
  accepts the index. The app never regenerates this dataset, so this is the last chance to catch a
  mismatch before the files are published.

The checks that judge the constructed dataset's fitted network don't apply, since there is no fitted
network. [testing-alien-generator.md](testing-alien-generator.md) describes the shared checks.

## Regenerating and publishing

```bash
npm run generate:alien-trained
```

This trains the model, writes `data/alien-data-3-trained/` (ignored by git), and prints a summary:
accuracy and error rates for the trained model and, for comparison, for the "world-outcomes model",
fitted on the authored scores the way the constructed model is; recovery and explained variance per
pathway; importance agreement; each attribute's correlation with its authored and trained pathway;
and a `PASS` or `FAIL` line per check. It exits nonzero when a check fails, but writes the dataset
either way so it can be inspected.

The build never runs it. The app reads the trained dataset from S3, like the Yelp data, at the URL
in the `baseUrl` of `alien3TrainedDataset` in `src/lab/shared/datasets/alien-dataset.ts`. To
publish a run, give it a version:

```bash
npm run generate:alien-trained -- --upload v3
```

It uploads only when every check passes, using your AWS CLI login, and prints the URL to put in
`baseUrl`. It refuses a version that already exists: deployed releases and branch builds keep
reading the version they were built with, so a regenerated dataset always goes to the next version,
and the `baseUrl` change ships with the code change that needed it. `v2` is the dataset described
here: `v1` with its layers described in `metadata.layers`.

If the upload fails partway, the version holds some files, and a rerun refuses it as existing.
Nothing reads a version until `baseUrl` names it, so remove the partial upload with
`aws s3 rm --recursive <the version's s3:// folder>`, which the error prints, and run it again.

`src/core/network/__fixtures__/alien3-trained-v2.json` holds the published network and ten of its
conversations, with their published classification, probability and activations. A Jest test checks
that the app's forward pass still gives those values, and another that the fixture's version is the
one `baseUrl` names, so a later app change that the published data doesn't follow fails in CI. When
`baseUrl` moves to a new version, rebuild the fixture from it, as its note says.

When to regenerate:

- **A change that alters the trained output**, such as the world config, the shared world code, or
  the SHAP settings: run `npm run generate:alien-trained`, check that every check passes, upload it
  as the next version, and commit the new `baseUrl` and the rebuilt fixture with the change.
- **A change that alters the random draws** the encoder depends on: its initial weights, its
  dropout masks, or the order of draws from the shared generator. The shipped seed may stop working,
  so search seeds again. Set `encoder.seed` in `generator/alien-trained/config.ts` to each of 1 to 20
  in turn, run the generator, and note the `fa-recovers-pathways` line. Keep the bar at 0.94. Of the
  seeds that pass every check, use the one whose lowest recovery correlation is highest, update "The
  encoder seed" above to match, then regenerate and upload as above. If no seed passes, don't lower
  the bar; the change needs another look.
