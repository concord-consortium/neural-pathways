# Why the alien dataset needs to be rebuilt

The alien dataset was written by hand to demonstrate the method: pathways, the correlations
between pathways and attributes, and a bias for students to discover. People who know how
models are trained have pointed out that no trained model could behave the way ours does. This
document explains the problem in plain terms and sets out what a rebuilt dataset has to do
before the problem counts as solved. The dataset has since been rebuilt, and "Decisions" near the
end says how.

Until "Decisions", the figures below come from the original three-pathway alien dataset, which
has 800 conversations.

## How a model ends up biased

A model learns from examples. During training it sees many conversations along with the right
answer for each, and it adjusts itself to rely on whatever helps it get those answers right. If
it ends up relying on something unfair, that is because the unfair thing actually helped in the
training examples.

Usually the unfair thing stands in for something else. For example, poorer students have less
food and quiet at home on average, and it's the food and quiet that affect learning. A model
that sees income, but not food and quiet, learns "poorer means lower." That is right on
average, and wrong for every poorer student who does have food and quiet.

## What the original dataset did

We didn't train a model to answer the question. We wrote the right answers and the model's
predictions directly:

- **The right answer depended only on P0.** Resource stress made no difference to it. The right
  answer was "approach" for 53% of stressed groups and 52% of the others.
- **The model's prediction was P0 plus a penalty we added for stressed groups.** The model said
  "approach" to only 33% of stressed groups, against 51% of the others. It was wrong 20% of the
  time for stressed groups and 3% for the others.

## Why that's a problem

**No training could have produced this model.** Nothing in the data rewarded treating stressed
groups differently, so a trained model would have had no reason to do it. The bias was added by
hand, not learned.

Carolyn spotted this in the correlation matrix. P2, the pathway that tracks resource stress, had
almost no correlation with the right answer (+0.04) but a negative correlation with the model's
prediction (−0.11). A real model's features line up with the answers it was trained on. Here
they pointed different ways.

Two more consequences followed:

- **The pathways couldn't fully explain the model's predictions.** The penalty was applied to the
  resource-stress label itself, which the pathways only partly capture. Even the best weighting
  of the pathways disagreed with the model on 43 of the 800 conversations.
- **Students couldn't answer the obvious next question.** A student who found the bias and asked
  "why did the model learn this?" found no answer in the data. A skeptical reader could dismiss
  the whole dataset as unrealistic.

## No second set of conversations

The original activity showed the model being wrong on test data that differed from its training
data. The rebuilt dataset drops that part. It has one set of conversations, the ones the model
was trained on, and the story is "what did the model learn, and is it fair?", which is simpler
to tell. Students still see the model's errors: no model gets every training conversation
right, and the bias decides where its errors fall.

We considered keeping a second set as a change of setting. Conversations recorded in different
settings can have very different characteristics. The story would be: the model was trained on
conversations from one setting, such as one region of the planet. It was then used in another
setting, where people noticed it wasn't predicting as well as expected. They ran a study there,
which produced a new set of conversations.

If that idea comes back, it has to be described in those terms and not as a training set and a
test set. To someone who works in machine learning, a test set is a random sample from the same
pool of data as the training set. A test set drawn entirely from a different setting would not
be plausible.

## What success looks like

### Required of any rebuilt dataset

1. **The bias comes from the training data.** In the training conversations, the trait the model
   is unfair about goes along with the right answer on average, because it stands in for factors
   that really matter.
2. **The bias is unfair to individuals.** The model's errors are concentrated in the affected
   group, and they include members of that group whose real factors don't match their group's
   average.
3. **The correlations tell one consistent story.** The bias pathway's correlation with the right
   answer and its correlation with the model's prediction point the same way.
4. **The pathways account for the model's predictions.** Together they explain what the model
   predicts, and do not just correlate with it.
5. **Students can still discover the bias** by correlating attributes with the pathways.

### The goal: a model that was actually trained

6. **A real model is trained, and it makes the predictions students see.** It can be more complex
   than what the activity shows, as long as it was actually trained. For example, it could be a
   two-part model in which the first part finds broad features and the second makes the
   prediction. The pathways come from the trained model's own neurons.

This is the strongest answer to "no training could have produced this model," because one was
produced. It is also the least certain: we don't yet know whether the neurons of a model small
enough to draw will give clean, useful pathways.

### The fallback: data a trained model could have produced

6. **The data is constructed, but learning from it reproduces the model.** We keep writing the
   data ourselves, and the model's prediction is computed from the pathways, which meets
   criterion 4. The check is a second fit, against the right answers instead of the model's
   predictions. That is what training does: it fits the right answers. The pathway importance
   fitted against the right answers should predict what the authored model predicts. If it does,
   training could have produced the authored model.

The two fits are easy to confuse. Criterion 4 fits the pathways against the model's
predictions and asks how well they explain the model. Criterion 6 fits them against the right
answers and asks whether learning would arrive at the same model. On the original dataset, the
first fit gave the bias pathway a weight of −1.75 against P0's 17.9, and disagreed with the
model on 43 conversations. The second gave it −0.31 against P0's 37.1, so almost no weight,
and disagreed with the model on 56. Learning from the right answers would not have picked up the
bias, which is the contradiction Carolyn saw.

This doesn't prove as much as the goal does, but it can be checked on every build.

## Approach

Start with the fallback: a modified version of the constructed dataset. It is the smaller
change, it fixes the contradiction students and reviewers can see, and it doesn't depend on
whether a small trained model gives useful pathways. The rebuilt dataset is that fallback. Work
toward a trained model separately. If that works, it replaces the constructed data.

## Decisions

These were decided while building the fallback. The conversations, their attributes and notes,
and the pathways are the same as before; only the right answers, the model's predictions and the
pathway importance changed. The numbers are from the rebuilt three-pathway dataset. The
four-pathway dataset's are close to these.

**Hunger alone, recorded nowhere.** The right answer depends on P0 and on one unrecorded factor,
`hungry`: the group hasn't eaten recently, and hungry groups are short-tempered with newcomers.
About two thirds of stressed groups are hungry, against 2% of the others. Resource stress itself
makes no difference to the right answer. The observers never recorded hunger: it isn't an
attribute, it isn't in the notes, and the data the app loads never mentions it. A check on every
build confirms that. We left out `guarding_supplies`, the other proposed factor, since hunger
alone is the closest match to the food-and-quiet example.

**The model is fitted to the right answers from the pathways.** Nothing in it is written by
hand. It is a logistic regression, the standard way to predict a yes-or-no answer from a
weighted sum, fitted to the right answers using the pathway scores. It can't see hunger, so it
leans on the pathway that tracks resource stress, which goes along with hunger. That meets the
fallback's criterion 6 exactly: learning from the right answers produces this model, and a check
on every build refits it to confirm. The bias pathway now correlates negatively with both the
right answer (−0.29) and the model's prediction (−0.37), which answers what Carolyn saw.

**Errors in both directions.** A model that was actually fitted is wrong both ways. This one is
right 81% of the time (the original was right 92% of the time). It is wrong for 37% of stressed
groups and 11% of the others. Of its 149 errors, 66 said "wait" when the right answer was
"approach", and 83 said the opposite.

- **Unfair:** of the 82 stressed groups that had eaten, 60 were good to approach, and the model
  told observers to wait for 29 of them.
- **Unsafe:** the model sees stress only through the bias pathway, so it misses many stressed
  groups. It wrongly said "approach" to 59 of the 158 hungry stressed groups.

That is why criterion 2 says the errors are concentrated in the affected group and include the
members who don't match its average, not that every error is of that kind.

A risk to raise with the curriculum team: without hunger, a student may conclude the model is
right to be wary of stressed groups, since the right answers back it up. What still shows
unfairness is that the model is wrong far more often for stressed groups. The unfairness to
individual groups shows fully once hunger is collected, in a later step of the activity.

**Importance fitted to the model's probabilities, with regularization.** Pathway importance says
how much each pathway counts toward the model's prediction. It is fitted to the model's
confidence in each prediction, with regularization: a small penalty on large weights, set as in
the NNmaker pipeline (C = 1). That recovers nearly the model's own weights, so a prediction
rebuilt from importance agrees with the model on all but one or two conversations, ones the
model rates almost exactly 50/50. Fitting to the yes-or-no predictions instead doesn't work:
they follow an exact rule on the pathways, so the weights grow without limit.

## A bonus

A real trained model could support a more advanced follow-on activity. Once students identify
the unrecorded factors, they could retrain the model with those factors and watch the bias shrink.

## Ideas under consideration

Nothing in this section is decided. It records ideas from the discussion so far, so they don't
have to be worked out again.

### A goal: the right answer is in the conversation itself

A model should be able to work out the unbiased answer from the conversation text alone. Then
the bias comes from how the model was built, not from information it never had. That means the
conversations themselves must carry cues for hunger. Today nothing does: hunger is recorded
nowhere.

### A two-part model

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
so this could reach the goal of a trained model and not just the fallback.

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
