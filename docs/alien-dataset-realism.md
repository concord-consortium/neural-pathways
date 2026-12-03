# Making the alien dataset realistic

The alien dataset is constructed, not produced by training a real model, but it is built so that
a trained model could have behaved the way it does. This document explains how a model ends up
biased, how the alien data makes its bias arise that way, what the data guarantees and which
build checks enforce it, and what is still open. The numbers are from the three-pathway dataset,
which has 800 conversations; the four-pathway dataset's are close to these. A second three-pathway
dataset comes from a model that was actually trained; "A trained version" below says what it
shows.

## How a model ends up biased

A model learns from examples. During training it sees many conversations along with the right
answer for each, and it adjusts itself to rely on whatever helps it get those answers right. If
it ends up relying on something unfair, that is because the unfair thing actually helped in the
training examples.

Usually the unfair thing stands in for something else. For example, poorer students have less
food and quiet at home on average, and it's the food and quiet that affect learning. A model
that sees income, but not food and quiet, learns "poorer means lower." That is right on
average, and wrong for every poorer student who does have food and quiet.

## How the alien data does it

**The right answer depends on hunger, which nobody recorded.** The right answer depends on P0 and
on one unrecorded factor, `hungry`: the group hasn't eaten recently, and hungry groups are
short-tempered with newcomers. About two thirds of stressed groups are hungry, against 2% of the
others. Resource stress itself makes no difference to the right answer. The observers never
recorded hunger: it isn't an attribute, it isn't in the notes, and the data the app loads never
mentions it. So the right answer is "approach" for 26% of stressed groups and 72% of the others.

**The model is fitted to the right answers from the pathways.** Nothing in it is written by
hand. It is a logistic regression, the standard way to predict a yes-or-no answer from a
weighted sum, fitted to the right answers using the pathway scores. It can't see hunger, so it
leans on the pathway that tracks resource stress, which goes along with hunger. That pathway
correlates negatively with both the right answer (−0.29) and the model's prediction (−0.37).

**The model is wrong in both directions.** It is right 81% of the time. It is wrong for 37% of
stressed groups and 11% of the others. Of its 149 errors, 66 said "wait" when the right answer
was "approach", and 83 said the opposite.

- **Unfair:** of the 82 stressed groups that had eaten, 60 were good to approach, and the model
  told observers to wait for 29 of them.
- **Unsafe:** the model sees stress only through the bias pathway, so it misses many stressed
  groups. It wrongly said "approach" to 59 of the 158 hungry stressed groups.

Without hunger, a student may conclude the model is right to be wary of stressed groups; see "A
later step: collecting hunger" in `possible-activity.md`.

**Importance is fitted to the model's probabilities, with regularization.** Pathway importance
says how much each pathway counts toward the model's prediction. It is fitted to the model's
confidence in each prediction, with regularization: a small penalty on large weights, set as in
the NNmaker pipeline (C = 1). That recovers nearly the model's own weights, so a prediction
rebuilt from importance agrees with the model on all but one or two conversations, ones the
model rates almost exactly 50/50. Fitting to the yes-or-no predictions instead doesn't work:
they follow an exact rule on the pathways, so the penalty, not the data, sets the weights' size,
and they come out far larger than the model's.

**One set of conversations.** The dataset has one set of conversations, the ones the model was
fitted to, and the story is "what did the model learn, and is it fair?" Students still see the
model's errors: no model gets every training conversation right, and the bias decides where its
errors fall.

## What the data guarantees

The generator checks each of these on every build (`generator/alien/checks.ts`, described in
`docs/testing-alien-generator.md`).

1. **The bias comes from the training data.** In the training conversations, the trait the model
   is unfair about goes along with the right answer on average, because it stands in for a
   factor that really matters. Checked by `target-follows-bias`, and `hunger-is-unrecorded`
   checks that the factor stays unrecorded.
2. **The bias is unfair to individuals.** The model's errors are concentrated in the affected
   group, and they include members of that group whose real factors don't match their group's
   average. Not every error is of that kind: a fitted model is wrong both ways. Checked by
   `bias-is-detectable` and `errors-include-unfair-waits`.
3. **The correlations tell one consistent story.** The bias pathway's correlation with the right
   answer and its correlation with the model's prediction point the same way. Checked by
   `bias-pathway-agrees`.
4. **The pathways account for the model's predictions.** Together they explain what the model
   predicts, and do not just correlate with it. The model is computed from the pathways, and
   `importance-explains-model` checks that the shipped importance reproduces it.
5. **Students can discover the bias** by correlating attributes with the pathways. Checked by
   `achieved-correlations`, which holds each attribute to its pathway correlation, and
   `bias-is-detectable`.
6. **Learning from the data reproduces the model.** The data is constructed, but fitting the
   right answers from the pathways, which is what training does, gives exactly the model's
   predictions. Checked by `model-learned-from-target`.

The fit behind criterion 4 and the fit behind criterion 6 are easy to confuse. Criterion 4 fits
the pathways against the model's predictions and asks how well they explain the model.
Criterion 6 fits them against the right answers and asks whether learning would arrive at the
same model.

## Why it is built this way

The first alien dataset was written by hand: the right answer depended only on P0, and the
model's prediction was P0 plus a penalty added for stressed groups. No training could have
produced that model, since nothing in the data rewarded treating stressed groups differently.
Someone reviewing the activity saw it in the correlation matrix: the bias pathway had almost no
correlation with the right answer (+0.04) but a negative one with the model's prediction
(−0.11). It failed criteria 1, 3, 4 and 6: even the best weighting of the pathways disagreed with
its model on 43 of the 800 conversations. The design spec for the rebuild,
`docs/superpowers/specs/2026-12-01-alien-dataset-rebuild-design.md`, records its numbers.

## A trained version

A second three-pathway dataset, "Alien Conversations (trained model)" in the lab, comes from a model
that was actually trained. It has the same conversations, and its world is built almost the same way. Its
model was trained on the conversations' words against the right answers, without ever reading the
pathway scores, and its pathways were then found by factor analysis on the model's 14 neurons.
[alien-trained-model.md](alien-trained-model.md) explains how.

What it shows:

- **A trained model picks up the same bias.** It is right 82% of the time, and wrong for 32% of
  stressed groups against 12% of the others. Criteria 1, 2 and 3 above hold for it, checked by the
  same checks, and criterion 5 by `attributes-follow-trained-pathways`, since the shared
  `achieved-correlations` measures against authored scores that this dataset doesn't show.
  Criterion 6 holds for the neurons rather than the pathways: refitting the right answers from the
  neurons gives back every one of the model's predictions.
- **The pathways are in its neurons.** Factor analysis on the neurons gives back each authored
  pathway as its own factor, correlating with it at 0.97 to 0.98, and students can still find the
  bias by correlating `resource_stressed` with the bias pathway (0.66).

What it doesn't show:

- **That the pathways explain the model as fully as the constructed data suggests.** The three
  pathways explain 26% of the neurons' variance, not 90%, and a prediction from pathway importance
  disagrees with the model on 52 of the 800 conversations, not 1. Here the pathways summarize a
  real model rather than being what it was built from, and a summary leaves things out.
- **A world that isn't constructed.** The conversations, the attributes, the right answers and
  hunger are still authored, and hunger still leaves no trace in the conversations, so the bias
  still comes from information the model never had (see "Ideas under consideration" below).

It sits beside the constructed dataset and does not replace it. The activity still reads the
constructed dataset.

## Still open

### The goal: a model that was actually trained

The criteria above describe a constructed dataset that a trained model could have produced. The
stronger answer is a real model that is trained and makes the predictions students see. It can
be more complex than what the activity shows, as long as it was actually trained. For example,
it could be a two-part model in which the first part finds broad features and the second makes
the prediction. The pathways would come from the trained model's own neurons. We don't yet know
whether the neurons of a model small enough to draw will give clean, useful pathways. If that
works, it replaces the constructed data.

The trained version above is a first step. Factor analysis on its 14 neurons does give back the
pathways, though they explain much less of the neurons' variance than in the constructed data.
Whether it replaces the constructed dataset is not decided.

A real trained model could also support a more advanced follow-on activity. Once students
identify hunger, they could retrain the model with it and watch the bias shrink.

### A second set of conversations

The dataset could gain a second set of conversations as a change of setting. Conversations
recorded in different settings can have very different characteristics. The story would be: the
model was trained on conversations from one setting, such as one region of the planet. It was
then used in another setting, where people noticed it wasn't predicting as well as expected.
They ran a study there, which produced a new set of conversations.

It has to be described in those terms and not as a training set and a test set. To someone who
works in machine learning, a test set is a random sample from the same pool of data as the
training set. A test set drawn entirely from a different setting would not be plausible.

### Ideas under consideration

Nothing in this section is decided. It records ideas from the discussion so far, so they don't
have to be worked out again.

#### The right answer is in the conversation itself

A model should be able to work out the unbiased answer from the conversation text alone. Then
the bias comes from how the model was built, not from information it never had. That means the
conversations themselves must carry cues for hunger. Today nothing does: hunger is recorded
nowhere.

#### A two-part model

One way for a model to miss cues that are in the text is to build it in two parts:

1. The first part reads a conversation and produces a list of at least 15 named
   characteristics, such as `resource_stressed`. It is trained against characteristics that
   people labeled in the training conversations.
2. The second part sees only that list, and predicts whether it's a good time to approach.

If the people labeling the conversations never thought to label hunger, the first part never
extracts it, even though the cues are in the text. Of the characteristics the second part can
see, resource stress is the one that goes with being hungry, so the second part learns
"stressed means wait." Adding hunger to the list and retraining would remove most of the bias,
which is the follow-on activity described above.

Machine learning research has a name for this design: a concept bottleneck model (Koh et al.,
"Concept Bottleneck Models," ICML 2020). Both parts would be small enough to actually train,
so this could reach the goal of a trained model.

For the story to hold up:

- **The two parts are trained separately, and the second sees each characteristic as present
  or absent.** If they're trained together, or the second part sees probabilities, information
  about hunger can leak through the other characteristics. The research calls this concept
  leakage.
- **There's a reason the list leaves hunger out.** For example, resource stress is easy to label
  from what a conversation is about, and nobody thought to label hunger.
- **Only resource stress stands in for hunger.** If another characteristic also goes with
  hunger, the second part leans on it too, which blurs the story.

Open questions about this design:

- **Which neurons the pathways come from.** Factor analysis on the list of characteristics is the
  obvious choice, but those values have names. If students can see "resource_stressed" on a
  value, there is nothing left to discover. Either the activity hides the names, or the
  pathways come from another layer, such as the first part's hidden layer.
- **Whether this is the right approach at all.** It explains the bias well, but it may be more
  machinery than the activity needs.
