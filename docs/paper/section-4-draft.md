# Section 4 draft: pedagogical dataset and computational model design

Working draft for the paper's section 4. Source notes (`[source: …]`) point to the repository and
come out before the text goes into the paper's Google Doc. `[TEAM REVIEW NEEDED]` marks decisions
that only the developers have seen; the list at the end says what each one is. The word count
(at most 1,500) is of the main text without source notes.

<!-- main-text-start -->

## 4 Pedagogical dataset and computational model design

### 4.1 Why a purpose-built dataset

The neural pathways method treats a pathway as a factor: a pattern of neurons whose activations
rise and fall together across many inputs, found by factor analysis of a trained model's neuron
activations (Fiacco, 2023) [CITATION NEEDED]. Factor analysis models each neuron as a weighted
mix of a few shared, unobserved factors plus variation of its own [source: docs/data/factor-analysis.md, "Key concepts"]. This project first applied the method to a DistilBERT classifier of Yelp restaurant
reviews. Only two of its six or seven pathways could be interpreted, sentiment and emotional
intensity [source: doc/datasets.md, "Catalog"; docs/data/neural-pathways-review.md,
"Discovery hasn't worked well in practice for our project"]. A student following the method to its end
"finds nothing, which teaches that the method doesn't work" [source:
docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md, "Motivation"]. The
activity needs interpretable pathways, tied to the predictions, that students discover rather
than are told about [source: docs/data/neural-pathways-review.md,
"Open question: how to get pathways students can explore" and "What pathways do well"].

We therefore built a dataset in an invented language, for three reasons [source:
docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md, "Why an invented
language"]. Students cannot shortcut by reading: alien text is opaque, so
pathways, attributes and word effects are the only route to an answer. Pathways can be
designed to have meaning. And 30 words are few enough to inspect every word's effect. The words carry numerical
weights but no meanings or English translations, because nothing generated the words from
meanings [source: docs/superpowers/specs/2026-08-03-alien-dataset-generator-design.md,
"Vocabulary"]. [TEAM REVIEW NEEDED]

### 4.2 The alien dataset

The dataset holds 800 conversations among aliens, each with an observer's field notes. The
model's question is "is now a good time to approach them?", chosen because it "has real stakes
for the observer" and "cannot be answered by translating the words" [source:
docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md, "Scenario"].

Three pathways were authored. Each is tied to ten of the 30 words, five that raise its score and
five that lower it, at five different magnitudes [source: generator/alien/config-common.ts,
`WORD_GROUPS` and `MAGNITUDES`]. P0 carries the right answer, P1 a pattern the
answer does not depend on, and P2 the bias. They carry 55%, 35% and 10% of
the variance [source: docs/superpowers/specs/2026-08-07-three-pathway-alien-dataset-design.md,
"Variance split: 55 / 35 / 10"]. Four was a starting guess; only the truth and bias roles are essential [source:
docs/superpowers/specs/2026-08-07-three-pathway-alien-dataset-design.md, "Why" and "What the
three-pathway dataset is"].

Observers record nine attributes [source: generator/alien-config.ts, `threePathwayConfig`].
Three follow a pathway at a chosen strength: voices raised (correlation 0.65 with P0), engaged in
a task (0.35 with P1) and resource stress (0.65 with P2). Six are decoys. Four are hidden until a
student "commissions" a coder to code them, which models a constraint of qualitative research:
"you must choose what to look for before you know whether it will pay off" [source:
docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md, "Attribute
visibility"]. The different strengths come from an original design in which "discovery requires
progressively better tools rather than progressively more staring" [source:
docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md, "Motivation"].

The bias attribute is resource stress, coded from the surroundings. It was chosen over an obviously illegitimate attribute "precisely because it is
arguable": a student can object that the model is right to use it, an objection that is "the same
one real biased systems are defended with" [source:
docs/superpowers/specs/2026-08-03-alien-dataset-generator-design.md, "The planted bias"]. The
activity asks students to judge whether it is acceptable for the model to use it [source: the
curriculum design (Google Doc), "Version 2 (current)"].

The right answer depends on P0 and on hunger, which no observer recorded [source:
generator/alien/outcomes.ts, `solveOutcomes`]:

> if (P0 − 2·hungry + 0.45 + 0.05·ε > 0) "approach" else "wait",

where hungry is 1 for a hungry group and 0 otherwise, and ε is standard normal noise. Hunger is drawn with probability 0.65 in stressed groups and 0.02 in others
[source: generator/alien-config.ts, `HUNGER`], so although resource stress has no effect of its own, the right answers lean against them: "approach" is right for 26% of them and 72% of the others [source:
docs/alien-dataset-realism.md, "How the alien data does it"]. As in real systems, a recorded
attribute stands in for a cause the model cannot see [source:
docs/alien-dataset-realism.md, "How a model ends up biased"].

### 4.3 How the constructed model is built

The model is built in six steps. Standardizing means rescaling across the
800 conversations to mean 0 and standard deviation 1.

1. **Words.** Each conversation draws one latent factor per pathway, fₚ ~ N(0, 1), then 12–40
   words in 3–6 turns, each word with probability proportional to exp(0.8 Σₚ fₚwₚ), where wₚ is
   the word's weight on pathway p. A conversation's score on a pathway is the sum of its words'
   weights, standardized [source: generator/alien/conversations.ts, `drawConversation` and `buildCorpus`].
2. **Right answers.** Hunger is drawn and the right answer computed by the equation above.
3. **Fit.** A logistic regression, which turns a weighted sum of inputs into a probability, is
   fitted on all 800 conversations to predict the right answer from the three pathway scores. A penalty
   on large weights (L2 regularization, C = 1) keeps them modest. The fit gives
   P(approach) = σ(0.516 + 2.197·P0 + 0.009·P1 − 1.108·P2), with σ the logistic function [source:
   generator/alien/outcomes.ts, `solveOutcomes`]. [TEAM REVIEW NEEDED]
4. **Predictions.** The model predicts "approach" when that probability is at least 0.5. It is 81%
   accurate, wrong for 37% of stressed groups and 11% of the others, in both directions: unfair to
   well-fed stressed groups and unsafe with hungry ones [source: docs/alien-dataset-realism.md,
   "The model is wrong in both directions"]. Its negative weight on P2 is how the bias enters: P2
   follows resource stress, which stands in for hunger.
5. **Neurons.** Fourteen neuron activations are built from the pathway scores. Each standardized
   activation is the scores times the pathways' loadings on that neuron plus noise of its own,
   scaled so the pathways explain 0.90 of the variance [source: docs/alien-activations.md, "How
   the activations are built"]. The loadings, how strongly each pathway drives each neuron, start
   random and are adjusted until the pathways explain 55%, 35% and 10% of the 0.90, in the form
   factor analysis returns [source: generator/alien/activations.ts, `drawSketch`, `solveLoadings`
   and `buildActivations`; generator/alien-config.ts, `targetVarianceShares`]. Fourteen is what the interface design shows; 0.90 matches the
   Yelp pipeline [source:
   docs/alien-activations.md, "Why 14 neurons"; docs/superpowers/specs/2026-09-15-alien-activations-design.md,
   "Decisions"].
6. **Network.** The drawn network, an input layer of 10 units computed from the word counts,
   hidden layers of 8 and 6 units, and two outputs, is fitted so its 14 hidden units track the 14
   neurons (r 0.87–0.95) and its outputs reproduce all 800 predictions [source:
   docs/alien-activations.md, "The fitted network"]. The shape was kept from the project's
   prototype [source: docs/superpowers/specs/2026-10-16-alien3-network-design.md, "Decisions"]
   [DESIGN RATIONALE NEEDED: why two hidden layers]. The network approximates the neurons rather
   than generating them because factor analysis assumes no neuron is computed from another, and
   the second hidden layer is computed from the first [source:
   docs/superpowers/specs/2026-10-16-alien3-network-design.md, "Why approximate, not generate"].

The model is fitted rather than written because the first version's hand-written penalty for
stressed groups was rewarded by nothing in the data, and a reviewer saw it in the correlation
matrix [source: docs/alien-dataset-realism.md, "Why it is built this
way"]. A fitted model is, by construction, what learning from this data produces [source:
docs/superpowers/specs/2026-12-01-alien-dataset-rebuild-design.md, "Approaches considered"].

### 4.4 Identifying pathways, and a trained check

Each neuron is standardized. Factor analysis
finds loadings L, each pathway's weights across the neurons, and noise variances Ψ, the variation
no pathway explains. A conversation's pathway scores are x Lᵀ(L Lᵀ + Ψ)⁻¹ for its standardized
activations x, and its activations are reconstructed as scores × L. A pathway's explained variance
is its summed squared loadings divided by the number of neurons [source: docs/data/factor-analysis.md,
"Projecting", "Reconstructing" and "Explained variance"]. On the 14 constructed neurons, factor
analysis returns each authored pathway as its own factor (score correlations 0.98–0.99), and
explained variance rises 0.50, 0.82, 0.90, 0.90 with one to four factors, so the Yelp pipeline's rule
of adding factors until 90% would choose three [source: generator summary of `npm run generate:alien`,
"FA recovery" and "refit explained variance by pathway count"; docs/data/factor-analysis.md,
"Fitting"].

Pathway importance, each pathway's influence on the prediction, is a second regularized logistic
fit, of the model's probabilities on the pathway scores. On the constructed data it agrees with the
model on 799 of 800 conversations [source: generator summary, "importance-explains-model";
docs/alien-dataset-realism.md, "Importance is fitted to
the model's probabilities, with regularization"]. [TEAM REVIEW NEEDED]

A pathway is a pattern of co-varying neurons, not a concept; students connect it to meaning by
correlating it with attributes, and even r = 0.65 leaves most of it unexplained [source: docs/data/neural-pathways-review.md, "The coverage argument is weaker than it
appears"].

To show that such pathways and bias can exist in a really trained model, we trained one on the
same conversations without them [TEAM REVIEW NEEDED]. Its 14 neurons
were trained as an autoencoder, which learns to compress its input (word shares) and rebuild it;
a logistic classifier on them was then fitted to the right answers [source: docs/alien-trained-model.md, "Training in two stages"]. It is 82%
accurate, wrong for 32% of stressed groups and 12% of others [source:
docs/alien-trained-model.md, "How it differs from the constructed dataset"]. Three factors on its
neurons match the authored pathways at r 0.97–0.98 but explain only 0.256 of the neurons'
variance [source: docs/alien-trained-model.md, "Finding the pathways" and "Explained variance,
and why it is low"]. Only 2 of 20 training seeds recovered all three
pathways, and one of them was chosen, so the trained model shows that the pathways are possible,
not that they are likely [source: docs/alien-trained-model.md, "The encoder seed"; the
conclusion is Scott's, from his review of D25 in docs/paper/section-4-facts.md]. The activity
uses the constructed dataset [source: docs/alien-trained-model.md, opening].

### 4.5 Affordances and limitations

The coordinated design is intended to let students trace a bias from the model's errors to a
pathway, to the notes of its high-scoring conversations, to a hidden attribute, and to the
training data: "the model didn't invent the bias. It learned it from the right answers it was
trained on" [source: docs/possible-activity.md, "Process"].

The central trade-off is authenticity against interpretability. The constructed dataset
guarantees pathways that mean something and a bias that can be found; the trained model shows that
the real relation is looser [source:
docs/alien-dataset-realism.md, "A trained version"]. The world and its answers are authored. Hunger leaves no trace in the
conversations, so the bias comes from information the model never had, and until students collect
hunger they may conclude the model is right to be wary of stressed groups [source:
docs/alien-dataset-realism.md, "How the alien data does it"]. Students see only the training
conversations, which is simpler but leaves out using a model on data it has not seen [source:
docs/alien-dataset-realism.md, "One set of conversations"; the reasons are Scott's, from his
review of D14 in docs/paper/section-4-facts.md]. What the dataset
is designed to afford has not been demonstrated with learners; the formative evidence so far is
expert review of the dataset itself.

<!-- main-text-end -->

## Team review needed

Decisions in the main text that only the developers have seen. Partners reviewing the paper are
asked to look at each.

- 4.1, the vocabulary (D3): no filler words, no words on more than one pathway, no grammar and no
  English translations, unlike Jie's July language design. See the design rationale matrix for the comparison.
- 4.3 step 3, the model is fitted to the right answers (D12): seen by Jie in a review, but the team
  hasn't discussed the approach.
- 4.4, pathway importance as a fit to the model's probabilities (D13).
- 4.4, the trained model (D17, D22, D25, D26): training without the pathways, keeping three
  pathways though they explain only 0.256 of the variance, choosing the seed, and keeping the
  constructed dataset in the activity.

## Recommended figures and tables

- **Figure: how the constructed model is built.**
  - Content: the six steps of 4.3 as a pipeline: latent factors → words → pathway scores → (with
    hunger) right answers → logistic fit → predictions; pathway scores → 14 neurons → the drawn
    network, fitted to them and to the predictions.
  - Purpose: shows in one view what is authored, what is fitted, and what students see.
  - Suggested caption: "How the constructed dataset is built. Pathway scores come from the words;
    the model is fitted to the right answers; the neurons are built from the pathways, and the drawn
    network is fitted to approximate them."
  - Source materials: generator/alien/ (conversations.ts, outcomes.ts, activations.ts, network.ts).
- **Figure: one conversation with its field notes.**
  - Content: a conversation from the published dataset, its notes, attributes and pathway scores.
  - Purpose: shows readers what students see.
  - Suggested caption: "A conversation and the observer's field notes."
  - Source materials: the published constructed dataset.
- **Table: the nine attributes.**
  - Content: each attribute, visible or hidden, the pathway it follows and its correlation.
  - Purpose: shows the decoys, the hidden bias attribute and the graded strengths.
  - Suggested caption: "Observer attributes. Three follow a pathway; four are hidden until
    commissioned."
  - Source materials: generator/alien-config.ts, generator/alien/config-common.ts, the generator
    summary.
- **Figure: explained variance by number of factors, constructed and trained.**
  - Content: 0.50, 0.82, 0.90, 0.90 (constructed) against the trained model's curve, which levels
    off near 0.30.
  - Purpose: the authenticity trade-off in one picture.
  - Suggested caption: "Explained variance by number of factors in the constructed and trained
    models."
  - Source materials: the generator summaries; docs/alien-trained-model.md.

## Questions for the authors

### Technology developer

- Q1. Which layer of DistilBERT do the Yelp pipeline's 780 neurons come from?
- Q2. Is the generator's comment on the recovery threshold stale?
- Q4. Should the detailed error counts (26% / 72%; 29 of 60; 59 of 158) be confirmed from the
  published data?
- Q11. Which references should the paper use for factor analysis, logistic regression,
  regularization and autoencoders? Fiacco's thesis needs its full reference.
- Q13. Why did the attribute correlations move from the original design's 0.85 and 0.78 to 0.65?
- Q14. Is the orthogonality check's stated reason still current?
- Q17. What were the end-to-end classifier's accuracies measured on?
- Q18. Who were the reviewers who noticed the hand-written bias?
- Scott: why is a deterministic build better than a non-deterministic one? (design rationale
  matrix)

### Learning scientist

- Q3. Will the trained dataset replace the constructed one in the activity?
- Q5. Does the hand-written first dataset belong in section 4 or section 7?
- Q6. What is P1 for?
- Q8. What are the learning goals the dataset is meant to serve? (Section 3 should define them.)
- Q9. Has any learner used the activity with this dataset?
- Q10. How was the risk that students side with the model resolved?
- Q12. Why aliens, beyond the reasons in the language design?
- Q15. Will students ever get translations of words?
- Q16. What are students told about how the model was made?
- Q19. Why does the drawn network have two hidden layers?
- Q20. Are the design rationale matrix's hypothesized learning mechanisms right?

### Candidates for the expert review sessions

To suggest to Jie as additions to the expert review protocol, for Carolyn, Ritam and James:

- Predicting from the pathways alone, each pathway's score times its importance, gives the
  constructed model's prediction for 799 of 800 conversations. The near-perfect match was wanted,
  so that students have one less nuance to deal with. But for our trained model the same method
  agrees on only 93% of conversations. Could the near-perfect match teach students that pathways
  fully explain a model's predictions? (4.4)
- The trained model's pathways explain only about 25% of its neurons' variance, and adding more
  pathways raises that only to about 30%. This comes mostly from the limited input: 30 words,
  with no word order. So the 90% that the constructed model's pathways
  explain is probably not possible in a model trained on these conversations. Likewise, the
  network layout students are shown for the constructed model (10 → 8 → 6 → 2) could never
  produce the pathways they are shown. Are these impossible outcomes acceptable? Simulations
  also simplify systems in ways that create impossible outcomes, so the issue isn't new. But in a
  simulation they are more obvious, which makes it easier to identify them and decide to go
  ahead anyway. (4.3, 4.4)
- Does the vocabulary's simplicity (no filler, no grammar) undermine the dataset's authenticity?
  (4.1)

Note: the experts might be interested in how word contributions were measured for the trained
model (held, D24). That detail doesn't affect what students see, so it isn't one of the
candidates.

## Held decisions

- D4. Pathway scores as sums of word weights, so word contributions are exact — section 5 or an
  appendix.
- D5. Distinct word magnitudes — appendix or supplementary material.
- D6. Template field notes — section 6 (curriculum integration) or an appendix.
- D9. Why three pathways, in full — section 8 (discussion).
- D10. Why the variance split is 55 / 35 / 10 (the main text gives the split but not the reasons) — appendix or supplementary material.
- D13. The alternatives to fitting importance to the probabilities — appendix or supplementary
  material.
- D18. An autoencoder, not an end-to-end classifier, which overfitted — appendix or supplementary
  material.
- D19. Word shares as input, and averaged pathway scores — appendix or supplementary material.
- D20. Dropout — appendix or supplementary material.
- D21. No factor rotation — appendix or supplementary material.
- D23. Importance may disagree with the trained model (93% agreement) — section 8 (discussion) or
  an appendix.
- D24. Permutation SHAP for the trained model's word contributions — section 5 or an appendix.
