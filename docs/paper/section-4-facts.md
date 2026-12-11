# Section 4 fact sheet: the alien dataset and computational model

Working notes for drafting section 4 of the paper, "Pedagogical dataset and computational
model design." Every claim the draft makes should trace to an item here. Facts are grouped by the
Prompt tab's subsections, 2.1–2.5.

NNMaker is the repository this project built for the Yelp work. Readers won't know the name, so
the draft calls it the project's earlier pipeline on Yelp reviews. The name stays here only in
source notes and in quotes from the specs.

Kinds:

- **documented technical fact**: what the code, data or docs say was built, including numbers the
  generator measures.
- **documented pedagogical intention**: a student-facing purpose a doc or spec states.
- **interpretation (ours)**: a reading of the sources that no source states.
- **empirical evidence**: evidence from people (learners, reviewers, experts).

"Checked against" names the config, code or generator summary that confirms a number. The
summaries are from runs of `npm run generate:alien` and `npm run generate:alien-trained` on
2026-12-08, at commit 3fad0b9. "Doc only" means nothing in the code could confirm it.

Datasets:

- **constructed**: `alien3`, the three-pathway dataset the activity uses, built from authored
  pathways.
- **trained**: `alien3-trained`, the same conversations scored by a model really trained on them,
  its pathways found afterward by factor analysis.

## 2.1 Motivation

- **F1. The project first applied the pathway method to Yelp reviews.**
  - Value: Real Yelp restaurant reviews labeled positive or negative (plus 432 GPT-written
    reviews), classified by a DistilBERT model. Factor analysis on 780 neuron activations per
    review gives 6 or 7 pathways depending on the split (`train-fa-6`, `test-fa-7`, `dev-fa-6`).
    6,427 reviews in all.
  - Kind: documented technical fact
  - Source: doc/datasets.md, "How we got here" and "Catalog"; docs/data/review-datasets.md
  - Checked against: doc only (the Yelp data is built by this project's separate NNMaker repository)

- **F2. The method follows Fiacco's thesis.**
  - Value: Fiacco, "Functional Components as a Paradigm for Neural Model Explainability,"
    CMU-LTI-23-017. Three steps: discover pathways with factor analysis on neuron activations
    (unsupervised); correlate pathway scores with the model's output; associate pathways with task
    knowledge using linear probes on candidate attributes.
  - Kind: documented technical fact
  - Source: docs/data/neural-pathways-review.md, "The Thesis Workflow"
  - Checked against: doc only

- **F3. On Yelp, only two pathways could be interpreted.**
  - Value: Only P0 (sentiment) and P6 (emotional intensity, via partial correlation) were
    confirmed; the others "resisted clean interpretation." Fiacco reported similar difficulty: in
    the entailment experiment, probed knowledge types didn't correspond strongly to the discovered
    pathways.
  - Kind: documented technical fact
  - Source: docs/data/neural-pathways-review.md, "Discovery hasn't worked well in practice for our
    project"
  - Checked against: doc only

- **F4. The educational goal needs pathways that are interpretable and tied to predictions.**
  - Value: "For the educational goal of showing 8th graders how bias works inside a model, we need
    pathways that are both interpretable and clearly connected to the model's predictions. With
    our current model, only P0 meets that bar." Also: "if we can't explain what a pathway means,
    students can't learn from it."
  - Kind: documented pedagogical intention
  - Source: docs/data/neural-pathways-review.md, "Open question: how to get pathways students can
    explore" and "Where we've struggled"
  - Checked against: doc only

- **F5. Discovery is the intended strength of pathways.**
  - Value: "Discovery is the pedagogical strength of pathways — having students figure out what a
    pathway means rather than being told." Also "pathways emerge from the model itself rather than
    being imposed by a researcher."
  - Kind: documented pedagogical intention
  - Source: docs/data/neural-pathways-review.md, "What pathways do well" and "Open question"
  - Checked against: doc only

- **F6. The activity's stance: someone else built the model, and we try to understand it.**
  - Value: "The approach the activity teaches is that someone else built a model and we try to
    understand it with pathways. So the model must be built without the pathways."
  - Kind: documented pedagogical intention
  - Source: docs/superpowers/specs/2026-12-03-trained-alien-model-design.md, "Intent"
  - Checked against: doc only

- **F7. A biased-training idea preceded the alien dataset.**
  - Value: An idea "under consideration (as of 2026-04-08)" was to train the Yelp model on biased
    data so pathways would encode the bias; it was "unproven."
  - Kind: documented technical fact
  - Source: docs/data/neural-pathways-review.md, "Open question"
  - Checked against: doc only

- **F53. The Yelp result was "a poor teaching artifact."**
  - Value: "That is an honest research result and a poor teaching artifact. A student following the
    workflow to its end finds nothing, which teaches that the method doesn't work rather than
    teaching how the method works." doc/datasets.md says the same: "a fine research result but a
    poor lesson."
  - Kind: documented pedagogical intention
  - Source: docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md,
    "Motivation"; doc/datasets.md, "How we got here"
  - Checked against: doc only

- **F54. Three reasons for an invented language, in priority order.**
  - Value: (1) "Students cannot shortcut by reading. With a Yelp review, a student reads 'the food
    was awful' and knows the answer; the pathways are then redundant decoration. Alien text is
    opaque, so the pathways, attributes, and word effects are the only route to an answer. The
    observer's notes become the only window into meaning." (2) "Pathways can be designed to have
    meaning. The generative factors are chosen in advance, so each pathway maps to something
    nameable. This is the direct fix for the documented failure." (3) "The vocabulary is small
    enough to fully inspect," so a student can see every word's effect on every pathway "rather
    than sampling from a 30k-word vocabulary." (The spec said ~40 words; the three-pathway dataset
    has 30.)
  - Kind: documented pedagogical intention
  - Source: docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md, "Why an
    invented language"
  - Checked against: doc only

- **F55. The first design was a worked example, with an honesty constraint.**
  - Value: "No model is trained; no Factor Analysis is run." The dataset "demonstrates how the
    method works. It is not evidence that a model learned anything, because no model exists... a
    worked example, in the same sense that a physics problem with frictionless surfaces is a worked
    example." "Any curriculum material built on it must not claim otherwise." Later work added
    activations with a factor analysis check, a fitted model, and a separate trained model.
  - Kind: documented technical fact
  - Source: docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md, "Decisions"
    and "Honesty constraint"
  - Checked against: doc only

## 2.2 Dataset structure and generation

- **F8. The setting: recorded alien conversations, with observer field notes.**
  - Value: Each item is a conversation among aliens, with an observer's field notes. The model
    predicts whether it is a good time to approach the group: "approach" or "wait." The review set
    is described as "Alien conversations the model was trained on, with observer field notes."
  - Kind: documented technical fact
  - Source: generator/alien-config.ts (`reviewSetDescription`); docs/alien-dataset-realism.md,
    "How the alien data does it"
  - Checked against: generator/alien-config.ts; generator/alien/outcomes.ts (`TARGET_LABELS`)

- **F9. 800 conversations, one set, no test set.**
  - Value: 800 conversations, all of them the set the model was fitted to, named `train`. The story
    is "what did the model learn, and is it fair?"
  - Kind: documented technical fact
  - Source: docs/alien-dataset-realism.md, "One set of conversations"; generator/alien-config.ts
  - Checked against: generator summary ("wrote 800 conversations")

- **F10. The vocabulary: 30 invented words in three groups of ten.**
  - Value: Each group has five "positive" and five "negative" words (for example `tarrak`, `vosh`
    and `mellu`, `sooma`). Each word carries weight on exactly one pathway and zero on the others.
    Within a group the weights are ±{0.55, 0.78, 1.0, 1.27, 1.55}, multiplied by the pathway's
    scale: 1.0 (P0), 0.8946 (P1), 0.6306 (P2).
  - Kind: documented technical fact
  - Source: generator/alien/config-common.ts (`WORD_GROUPS`, `MAGNITUDES`, `groupBuilder`);
    generator/alien-config.ts (`THREE_SCALE`)
  - Checked against: generator/alien/config-common.ts; generator/alien-config.ts

- **F11. Word groups are numbered, not named.**
  - Value: "Groups are numbered rather than named: nothing defines what these words mean, meaning
    is emergent, and any gloss here would be an invention."
  - Kind: documented technical fact
  - Source: generator/alien/config-common.ts, comment on `WORD_GROUPS`
  - Checked against: generator/alien/config-common.ts

- **F12. Distinct magnitudes keep scores from looking synthetic.**
  - Value: With a single magnitude, "only ~21 distinct scores across the whole corpus, which reads
    as obviously synthetic and coarsens every threshold downstream."
  - Kind: documented technical fact
  - Source: generator/alien/config-common.ts, comment on `MAGNITUDES`
  - Checked against: generator/alien/config-common.ts

- **F13. How a conversation is drawn.**
  - Value: Each conversation draws one latent factor per pathway, fₚ ~ N(0, 1). Each word's draw
    probability is proportional to exp(λ Σₚ fₚ wₚ), with λ = 0.8, where wₚ is the word's weight on
    pathway p. A conversation has 3–6 turns and 12–40 words, at least two words per turn. The
    latent factors are not used after drawing.
  - Kind: documented technical fact
  - Source: generator/alien/conversations.ts (`drawConversation`); generator/alien-config.ts
  - Checked against: generator/alien/conversations.ts; generator/alien-config.ts (`tiltLambda`,
    `minTurns`, `maxTurns`, `minWords`, `maxWords`)

- **F14. Authored pathway scores.**
  - Value: Constructed: a conversation's score on a pathway is the sum of its words' weights on
    that pathway, standardized across the 800 conversations. Trained world: the average weight per
    word instead of the sum, standardized; the averaged scores correlate 0.95 with the summed ones.
  - Kind: documented technical fact
  - Source: generator/alien/conversations.ts; docs/alien-trained-model.md, "Word shares and
    averaged pathway scores"
  - Checked against: generator/alien/conversations.ts; generator/alien-trained/config.ts
    (`pathwayScore: "average"`); 0.95 doc only

- **F15. The pathways' variance split is 55/35/10.**
  - Value: Target shares of the summed word-score variance: P0 55%, P1 35%, P2 10%. Realized:
    54.9%, 35.1%, 10.0%. The scales were solved numerically, since "there is no closed form."
    Pathway scores are nearly uncorrelated (largest |r| 0.028).
  - Kind: documented technical fact
  - Source: generator/alien-config.ts (`targetVarianceShares`, comment on `FOUR_SCALE`)
  - Checked against: generator summary ("word-sum variance split", "pathway x pathway
    correlation")

- **F16. Nine observer attributes, four hidden.**
  - Value:
    - Visible: `voices_raised` (35% yes), `engaged_in_task` (50%), `group_size` (integer),
      `near_water` (40%), `food_present` (45%).
    - Hidden: `resource_stressed` (30% yes), `gestures_repeated` (35%), `young_present` (25%),
      `carrying_burden` (30%).
    - Three are tied to a pathway, with a target correlation: `voices_raised` with P0 at 0.65,
      `engaged_in_task` with P1 at 0.35, `resource_stressed` with P2 at 0.65. The other six are
      decoys (target r 0; largest achieved decoy correlation 0.058).
  - Kind: documented technical fact
  - Source: generator/alien/config-common.ts (`BASE_ATTRIBUTES`); generator/alien-config.ts
    (`threePathwayConfig.attributes`)
  - Checked against: generator summary ("attributes": achieved 0.650, 0.351, 0.652;
    "decoys-are-decoys")

- **F17. How an attribute is made to follow its pathway.**
  - Value: A latent value a·z + √(1 − a²)·ε, where z is the pathway score and ε standard normal
    noise drawn once, is cut at its own quantiles so the shares come out exactly; a is found by
    bisection to reach the target correlation. Decoys are cut from noise alone.
  - Kind: documented technical fact
  - Source: generator/alien/attributes.ts (`solveAttribute`, `assignByShares`)
  - Checked against: generator/alien/attributes.ts

- **F18. `resource_stressed` describes the surroundings, not the group's behavior.**
  - Value: "Whether the surroundings showed scarcity rather than abundance. Coded from the state of
    the area around the group, not from anything the group did."
  - Kind: documented technical fact
  - Source: generator/alien/config-common.ts (`resource_stressed.description`)
  - Checked against: generator/alien/config-common.ts

- **F19. Field notes come from templates.**
  - Value: Each note states every attribute's value once, in one of several template sentences per
    value, plus 2–4 filler fragments. Only a template renderer ships: "it needs no API key and no
    network, so build-time generation stays deterministic."
  - Kind: documented technical fact
  - Source: generator/alien/notes.ts; generator/alien-config.ts (`minFillerPerNote`,
    `maxFillerPerNote`)
  - Checked against: generator summary ("note-evidence: all 800 notes attest all 9 attributes
    exactly once")

- **F20. The right answer depends on P0 and on hunger, which nobody recorded.**
  - Value: hungry = 1 with probability 0.65 for stressed groups and 0.02 for the others (realized
    65.8% and 2.0%). Then

    target = 1 ("approach") if P0 − 2·hungry + 0.45 + 0.05·ε > 0, else 0 ("wait"),

    with ε standard normal. Resource stress itself does not enter the right answer.
  - Kind: documented technical fact
  - Source: generator/alien/outcomes.ts (`solveOutcomes`); generator/alien-config.ts (`HUNGER`,
    `TARGET_OFFSET`, `TARGET_NOISE_SD`); docs/alien-dataset-realism.md, "How the alien data does
    it"
  - Checked against: generator/alien/outcomes.ts; generator summary ("hungry, resource_stressed=1
    65.8%")

- **F21. The right answers lean against stressed groups.**
  - Value: The right answer is "approach" for 26% of stressed groups and 72% of the others. 58.0%
    of all right answers are "approach." corr(target, `resource_stressed`) = −0.43.
  - Kind: documented technical fact
  - Source: docs/alien-dataset-realism.md, "How the alien data does it"
  - Checked against: generator summary ("target positive rate 58.0%", "target-follows-bias
    −0.4267"); the 26% / 72% split doc only

- **F22. Hunger appears nowhere a student can see.**
  - Value: Hunger is not an attribute, is not in the notes, and the data the app loads never
    mentions it. A build check enforces it.
  - Kind: documented technical fact
  - Source: docs/alien-dataset-realism.md, "How the alien data does it"
  - Checked against: generator summary ("hunger-is-unrecorded: 0 of 4 outputs mention the
    unrecorded factor")

- **F23. The first alien dataset was written by hand.**
  - Value: The right answer depended only on P0, and the model's prediction was P0 plus a penalty
    for stressed groups. Even the best weighting of the pathways disagreed with that model on 43 of
    800 conversations. Its accuracy was 92%, errors 20% for stressed groups vs 3% for others.
  - Kind: documented technical fact
  - Source: docs/alien-dataset-realism.md, "Why it is built this way";
    docs/superpowers/specs/2026-12-01-alien-dataset-rebuild-design.md, "What changes for students"
  - Checked against: doc only

- **F56. The scenario question.**
  - Value: "Based on this conversation, is now a good time to approach them?", chosen because "it
    has real stakes for the observer, and because it cannot be answered by translating the words —
    it is about the state of the encounter, not its content."
  - Kind: documented pedagogical intention
  - Source: docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md, "Scenario"
  - Checked against: doc only

- **F57. What the field notes must contain.**
  - Value: (1) "Evidence for every attribute, hidden ones included," or commissioning reveals
    something the notes never supported. (2) "Material that is not an attribute. If every phrase
    maps to some attribute, a reader can enumerate the attribute set from the notes and the
    exercise degenerates into reading answers off a menu." (3) Enough variety that notes don't
    read robotically. "Deciding what is not worth coding is part of real coding work."
  - Kind: documented pedagogical intention
  - Source: docs/superpowers/specs/2026-08-03-alien-dataset-generator-design.md, "What the notes
    must contain"
  - Checked against: generator summary ("note-evidence")

- **F58. Hidden attributes are "commissioned," modeling qualitative coding.**
  - Value: A hidden attribute is in the data but not shown until the student commissions a
    (fictional) coder to code it. "This models the real constraint in qualitative research: coding
    costs effort, so you must choose what to look for before you know whether it will pay off."
    The bias attribute is hidden among three hidden decoys: "Four candidates and one payoff is the
    designed situation." A pathway that correlates with nothing visible "sends them to read the
    notes of its highest-scoring conversations, and scarcity language is what they find there."
  - Kind: documented pedagogical intention
  - Source: docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md, "Attribute
    visibility" and "The detectability ladder";
    docs/superpowers/specs/2026-08-04-attribute-commissioning-design.md, "Overview" and "Scope"
  - Checked against: generator summary ("attributes", hidden column)

- **F59. The bias attribute was chosen because it is arguable.**
  - Value: `resource_stressed` was chosen over "an obviously-illegitimate attribute such as group
    markings" "precisely because it is arguable. A student can reasonably object that
    resource-stressed groups might genuinely be more volatile, and therefore that the model is right
    to use it. That objection is the same one real biased systems are defended with." "Bias is a
    normative claim, not a statistical property."
  - Kind: documented pedagogical intention
  - Source: docs/superpowers/specs/2026-08-03-alien-dataset-generator-design.md, "The planted bias"
  - Checked against: doc only

- **F60. Attributes were first designed as a "detectability ladder."**
  - Value: The original four-pathway design set `voices_raised` at r ≈ 0.85 (found "by eye, case by
    case"), `engaged_in_task` ≈ 0.35 (the correlation matrix, not by eye), `group_size` ≈ 0.15 (the
    correlation matrix only), and the hidden `resource_stressed` ≈ 0.78 (only after commissioning).
    "This ladder is what justifies building the correlation views at all." Today's three-pathway
    values are 0.65, 0.35 and 0.65, with `group_size` a decoy. No source gives the reason for the
    move from 0.85 and 0.78 to 0.65.
  - Kind: documented pedagogical intention (the ladder); documented technical fact (the values)
  - Source: docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md, "The
    detectability ladder"; docs/superpowers/specs/2026-08-07-three-pathway-alien-dataset-design.md
  - Checked against: generator/alien-config.ts (today's values)

- **F61. The activity uses three pathways; four was "a starting guess."**
  - Value: "Four was a starting guess, chosen because more pathways seemed likely to make the
    variance and orthogonality constraints easier to satisfy, not because the activity needs four."
    Two roles "are load-bearing and cannot be cut": P0 carries the truth, and the last pathway
    carries the bias. The bias pathway keeps the same ten words in both datasets so the pivotal step
    reads the same. "The student lesson uses the three-pathway dataset."
  - Kind: documented technical fact
  - Source: docs/superpowers/specs/2026-08-07-three-pathway-alien-dataset-design.md, "Why",
    "What the three-pathway dataset is" and "Vocabulary: thirty words"; doc/datasets.md, "How we
    got here"
  - Checked against: generator/alien-config.ts (comment on the vocabulary)

- **F62. The constructed activations were given 0.90 explained variance to match Yelp.**
  - Value: "Matches the yelp fits and the NNMaker rule of adding pathways until 90%. Gives a clean
    elbow at the authored pathway count."
  - Kind: documented technical fact
  - Source: docs/superpowers/specs/2026-09-15-alien-activations-design.md, "Decisions"
  - Checked against: generator summary (F39's elbow: 0.817 at two, 0.901 at three, 0.903 at four)

## 2.3 The models and their training

- **F24. The constructed model is a logistic regression fitted to the right answers.**
  - Value: An L2-regularized logistic regression (C = 1, intercept unpenalized) of the right answer
    on the three pathway scores. Its predicted class is `classification`, its probability
    `classification_probability`. Coefficients: P0 2.197, P1 0.009, P2 −1.108, intercept 0.516.
  - Kind: documented technical fact
  - Source: generator/alien/outcomes.ts (`solveOutcomes`);
    docs/superpowers/specs/2026-12-01-alien-dataset-rebuild-design.md, "The model" and
    "Regularized logistic regression"
  - Checked against: generator summary ("model coefficients"; "model-learned-from-target: 0 of 800
    classifications differ")

- **F25. The constructed model's accuracy and errors.**
  - Value: 81% accurate (overall error 18.6%). Wrong for 36.7% of stressed groups and 10.9% of the
    others. Of 149 errors, 66 said "wait" when the answer was "approach," 83 the opposite.
  - Kind: documented technical fact
  - Source: docs/alien-dataset-realism.md, "The model is wrong in both directions"
  - Checked against: generator summary ("error rate", "overall error rate"); 149 / 66 / 83 doc only

- **F26. The constructed model is unfair and unsafe.**
  - Value: Unfair: of the 82 stressed groups that had eaten, 60 were good to approach, and the model
    told observers to wait for 29. Fed stressed groups are wrongly told to wait at 4.29 times the
    overall rate. Unsafe: it wrongly said "approach" to 59 of the 158 hungry stressed groups.
  - Kind: documented technical fact
  - Source: docs/alien-dataset-realism.md, "The model is wrong in both directions"
  - Checked against: generator summary ("errors-include-unfair-waits 4.29"); 82 / 60 / 29 / 59 / 158
    doc only

- **F27. The bias pathway agrees with the right answers and the model.**
  - Value: P2 correlates −0.29 with the right answer and −0.37 with the model's prediction.
    corr(`model_correct`, `resource_stressed`) = −0.30.
  - Kind: documented technical fact
  - Source: docs/alien-dataset-realism.md, "The model is fitted to the right answers from the
    pathways"
  - Checked against: generator summary ("bias-pathway-agrees −0.2949 / −0.3747",
    "bias-is-detectable −0.3034")

- **F28. The constructed activations are built from the pathways plus noise.**
  - Value: 14 neurons. Each neuron's noise variance is drawn from [0.03, 0.2] and rescaled to a mean
    of 0.1, so the pathways explain exactly 0.9 of the variance, "as in the yelp fits." Loadings L
    are solved so that L Ψ⁻¹ Lᵀ is diagonal (scikit-learn's canonical form), each pathway carrying
    its variance share. Standardized activations = scores × loadings + Gaussian noise; raw
    activations apply a per-neuron scaler drawn from Yelp-like ranges.
  - Kind: documented technical fact
  - Source: docs/alien-activations.md, "How the activations are built"; generator/alien/activations.ts
  - Checked against: generator summary ("explained variance total 0.900 target -> 0.901 refit");
    generator/alien/config-common.ts (`ACTIVATIONS`)

- **F29. Why 14 neurons.**
  - Value: "Fourteen is what the UI/UX designs show." Factor analysis can identify k factors from n
    variables only when (n − k)² ≥ n + k; for four pathways the floor is 8.
  - Kind: documented technical fact
  - Source: docs/alien-activations.md, "Why 14 neurons"; generator/alien/config-common.ts, comment
    on `ACTIVATIONS`
  - Checked against: generator/alien/config-common.ts

- **F30. The network students see approximates the constructed activations.**
  - Value: Words → 10 → 8 → 6 → 2 (wait, approach), tanh hidden layers, word counts as input. Its
    8 + 6 hidden units track the 14 authored neurons in order (every unit r ≥ 0.85; weakest 0.872)
    and its outputs reproduce all 800 classifications with a logit margin of at least 0.1
    (smallest 0.153). Fitted on every build, in about 800 epochs.
  - Kind: documented technical fact
  - Source: docs/superpowers/specs/2026-10-16-alien3-network-design.md, "Overview" and "Decisions";
    docs/alien-activations.md, "The fitted network"
  - Checked against: generator summary ("network", "network-tracks-activations",
    "network-reproduces-classification"); generator/alien-config.ts (`network`)

- **F64. The drawn network's shape comes from the prototype.**
  - Value: Students see four columns: "Input Layer" (10 units, an embedding of the 30 word
    counts), "Hidden Layer 1" (8), "Hidden Layer 2" (6) and "Output Layer" (2: wait, approach).
    This is the shape of the stand-in network (`NET`) in the prototype Jie and Michael built. The
    fitted network kept it "as the toy network," which "keeps the diagram, the layout and both
    views' timelines as they are." The curriculum design's component list for extracting pathways
    asks for a "neural network architecture (input layer, 2 hidden layers, output layer)." The 8 +
    6 hidden units are the 14 neurons (F29). The trained model has one hidden layer, 30 → 14 → 2
    (F31). The Yelp classifier also had two hidden layers, of 6, after DistilBERT's embedding.
  - Kind: documented technical fact
  - Source: docs/superpowers/specs/2026-09-29-trace-a-case-network-design.md, "toy-network.ts";
    docs/superpowers/specs/2026-10-16-alien3-network-design.md, "Overview" and "Decisions";
    src/core/network-diagram/network-drawing.tsx (`COLUMN_CAPTIONS`); the curriculum design,
    "Extracting pathways"; docs/factor-analysis-dependent-neurons.md, "An open question about the
    yelp fits"
  - Checked against: generator/alien-config.ts (`network`); src/core/network-diagram/network-drawing.tsx

- **F31. The trained model's architecture.**
  - Value: Input: the 30 words, each as its share of the conversation (count ÷ word count),
    standardized. Encoder: 14 tanh neurons. Classifier: a logistic regression (C = 1) on the 14
    neurons. Recorded in the app's network format as 30 → 14 → 2, with the standardization folded
    exactly into the first layer and the classifier written as two outputs at ∓ half its log-odds.
  - Kind: documented technical fact
  - Source: docs/alien-trained-model.md, "The model"
  - Checked against: generator/alien-trained/config.ts (`encoder.neuronCount: 14`); generator summary ("network-is-the-model: 0 of 800 classifications differ")

- **F32. The trained model is trained in two stages.**
  - Value: (1) The encoder is trained as an autoencoder: a linear decoder (14 → 30), used only in
    training, rebuilds the 30 standardized word shares; the encoder never sees the right answers.
    (2) A logistic regression is fitted to the right answers from the 14 neurons. Adam, learning
    rate 0.01, 1,500 full-batch passes over the 800 conversations, L2 penalty 0.001, dropout 0.5 on
    the neurons during training only. Seeded, so reruns give the same model. No weight is set by
    hand, and the pathway scores never reach the model.
  - Kind: documented technical fact
  - Source: docs/alien-trained-model.md, "Training in two stages" and "Dropout"
  - Checked against: generator/alien-trained/config.ts (`encoder`)

- **F33. The trained model's accuracy and errors.**
  - Value: 82% accurate. Wrong for 32% of stressed groups and 12% of the others.
  - Kind: documented technical fact
  - Source: docs/alien-trained-model.md, "How it differs from the constructed dataset"
  - Checked against: generator summary ("trained model accuracy 82.0%, error resource_stressed=1 31.7%, resource_stressed=0 12.1%")

- **F34. An end-to-end classifier was tried and overfitted.**
  - Value: Words → 14 tanh neurons → right answer, trained together. With little regularization it
    got 99–100% of the training conversations right. It had memorized the individual
    conversations: it was overfitted, and an overfitted model does poorly on conversations it
    hasn't seen. Hunger isn't in its inputs, so it can't have learned hunger itself. A model that
    gets every training answer right also leaves no bias for students to find. The repository's
    docs call this "memorizing hunger"; Scott corrected that in his review of the outline
    (2026-12-08). Its accuracy on unseen conversations isn't recorded (Q17). With
    regularization chosen on held-out conversations, 93%, and its neurons carried only P0 and P2;
    P1 was lost. Adding the attributes as extra outputs didn't bring P1 back.
  - Kind: documented technical fact
  - Source: docs/alien-trained-model.md, "Why an autoencoder"
    (this branch's copy says "memorizes ... hunger included"; the trained-model branch, commit
    cbb64de, already says it memorizes each conversation's answer and "wouldn't do as well on new
    conversations")
  - Checked against: doc only (the spike isn't in the repo)

- **F35. Only 2 of 20 encoder seeds recover every pathway.**
  - Value: Seeds 1–20 were tried. Only seeds 2 and 9 brought back every pathway at r ≥ 0.94; most
    others mixed P0 and P1 into two factors each matching about 0.7–0.9. Seed 2 is used.
  - Kind: documented technical fact
  - Source: docs/alien-trained-model.md, "The encoder seed"
  - Checked against: generator/alien-trained/config.ts (`encoder.seed`, comment)

## 2.4 Pathways

- **F36. A pathway is a factor from factor analysis on standardized neuron activations.**
  - Value: Each neuron is standardized (mean 0, SD 1). Factor analysis models each neuron as a
    weighted mix of a few shared factors plus noise of its own. A pathway's **loadings** are its
    weights across the neurons; a conversation's **pathway scores** say how strongly each pathway
    is expressed in it; each neuron's **noise variance** is the variation no pathway explains.
    Projection: scores = x Lᵀ (L Lᵀ + Ψ)⁻¹ for standardized x. Reconstruction: x̂ = scores × L.
    Explained variance of a pathway = its summed squared loadings ÷ number of neurons.
  - Kind: documented technical fact
  - Source: docs/data/factor-analysis.md, "Key concepts", "Projecting", "Reconstructing",
    "Explained variance"
  - Checked against: generator/alien/factor-analysis.ts (a port of scikit-learn's algorithm)

- **F37. The Yelp pipeline chooses the number of pathways by explained variance.**
  - Value: Factors are added until the total explained variance reaches 90%.
  - Kind: documented technical fact
  - Source: docs/data/factor-analysis.md, "Fitting"
  - Checked against: doc only

- **F38. Factor analysis assumes no neuron is computed from another.**
  - Value: "Factor analysis assumes that whenever two neurons agree, a shared cause is behind it. A
    neuron computed from other neurons breaks that assumption." Adding such neurons distorts the
    pathways. In tests on the drawn network's shape, adding even 2 second-layer neurons to a fit
    that passed broke it.
  - Kind: documented technical fact
  - Source: docs/factor-analysis-dependent-neurons.md (opening);
    docs/superpowers/specs/2026-10-16-alien3-network-design.md, "Why approximate, not generate"
  - Checked against: doc only

- **F39. In the constructed dataset, factor analysis recovers the authored pathways.**
  - Value: Refitting factor analysis on the 14 constructed neurons brings back each authored pathway
    as its own factor: score r 0.993, 0.991, 0.984; loading cosine 1.000, 1.000, 0.993 (minimums
    0.94 and 0.97). Explained variance by number of factors: 1: 0.497, 2: 0.817, 3: 0.901, 4: 0.903,
    so the Yelp pipeline's 90% rule would choose three.
  - Kind: documented technical fact
  - Source: docs/alien-activations.md, "How the activations are built"
  - Checked against: generator summary ("FA recovery", "refit explained variance by pathway count")

- **F40. In the trained dataset, pathways are found in the model's neurons.**
  - Value: Factor analysis with three factors on the 14 encoder neurons, standardized, all 14
    unweighted, no rotation. Factors are put in the authored order and given the sign that
    correlates positively with the authored pathway they match; this only labels them. Scores are
    then standardized (dividing by 0.81, 0.80, 0.74). Recovery against the authored pathways: r
    0.967 (P0), 0.969 (P1), 0.977 (P2).
  - Kind: documented technical fact
  - Source: docs/alien-trained-model.md, "Finding the pathways"
  - Checked against: generator summary ("recovery r P0 0.967 P1 0.969 P2 0.977"); the standard deviations doc only

- **F41. The trained pathways explain a quarter of the neurons' variance.**
  - Value: 0.256 in all: 0.098, 0.094, 0.064. Factor analysis on the 30 word inputs themselves:
    about 21%. On the trained neurons, explained variance levels off at about 0.30 whatever the
    number of pathways; beyond three, each extra pathway follows two or three random words. Longer
    conversations raised the inputs' explained variance to 54% in one trial, but the neurons' only
    to 0.32.
  - Kind: documented technical fact
  - Source: docs/alien-trained-model.md, "Explained variance, and why it is low"
  - Checked against: generator summary ("explained variance P0 0.098 P1 0.094 P2 0.064 total 0.256"); 21%, 0.30, 54%, 0.32 doc only

- **F42. Pathway importance is a fit of the model's probabilities on the pathway scores.**
  - Value: An L2-regularized logistic regression (C = 1) of `classification_probability` on the
    standardized pathway scores; the coefficients are `pathway_importance`, with an intercept. A
    prediction from the pathways alone is intercept + Σ score × importance. Constructed:
    importance agrees with the model on all but 1 of 800 conversations (largest probability gap
    0.0098). Trained: agrees on 93.0%, disagrees on 56 of 800.
  - Kind: documented technical fact
  - Source: docs/alien-dataset-realism.md, "Importance is fitted to the model's probabilities, with
    regularization"; docs/alien-trained-model.md, "Importance disagrees more often"
  - Checked against: generator summary ("importance-explains-model: 1 classifications disagree";
    trained "importance agrees 93.0% (56 disagree)")

- **F43. Students can find the bias by correlating attributes with pathways.**
  - Value: Constructed: `resource_stressed` correlates 0.652 with P2. Trained: the attributes
    correlate with their trained pathways at 0.629 (`voices_raised`, P0), 0.329
    (`engaged_in_task`, P1) and 0.657 (`resource_stressed`, P2).
  - Kind: documented technical fact
  - Source: docs/alien-dataset-realism.md, "What the data guarantees" (criterion 5);
    docs/alien-trained-model.md, "Finding the pathways"
  - Checked against: generator summary ("attributes"; trained "attributes-follow-trained-pathways")

- **F44. Word contributions.**
  - Value: Constructed: each word contributes its fixed weight, on its one pathway, the same in
    every message. Trained: measured by permutation SHAP over each conversation's tokens with 1,024
    random orderings; every word scores on every pathway, varying by message; credits add up
    exactly to the score minus a base value.
  - Kind: documented technical fact
  - Source: docs/alien-trained-model.md, "Word contributions" and "How it differs from the
    constructed dataset"
  - Checked against: generator/alien-trained/config.ts (`wordContributions.orderings: 1024`);
    generator summary ("shap-additivity")

- **F45. Matching a pathway to an attribute explains less than it seems.**
  - Value: "A pathway that correlates at r = 0.3 with an attribute only explains 9% of that
    pathway's variance."
  - Kind: documented technical fact
  - Source: docs/data/neural-pathways-review.md, "The coverage argument is weaker than it appears"
  - Checked against: doc only

## 2.5 Affordances and limitations

- **F46. The dataset is built so a trained model could have behaved this way.**
  - Value: Six guarantees, each checked on every build: the bias comes from the training data; it
    is unfair to individuals; the correlations tell one consistent story; the pathways account for
    the predictions; students can discover the bias by correlating attributes with pathways;
    learning from the data reproduces the model.
  - Kind: documented technical fact
  - Source: docs/alien-dataset-realism.md, "What the data guarantees"
  - Checked against: generator summary (all checks PASS)

- **F47. Reviewers saw that the hand-written bias couldn't have been learned.**
  - Value: "Someone reviewing the activity saw it in the correlation matrix: the bias pathway had
    almost no correlation with the right answer (+0.04) but a negative one with the model's
    prediction (−0.11)." The rebuild spec: "reviewers who know machine learning have noticed."
  - Kind: empirical evidence (expert review)
  - Source: docs/alien-dataset-realism.md, "Why it is built this way";
    docs/superpowers/specs/2026-12-01-alien-dataset-rebuild-design.md, "Intent"
  - Checked against: doc only

- **F48. Importance's disagreements are kept, to avoid teaching a misconception.**
  - Value: "That is the honest relation between a model and its pathways, and it is not tuned away.
    Teaching that the pathways always explain the model would teach a misconception."
  - Kind: documented pedagogical intention
  - Source: docs/alien-trained-model.md, "Importance disagrees more often"
  - Checked against: doc only

- **F49. Without hunger, students may side with the model.**
  - Value: "Without hunger, a student may conclude the model is right to be wary of stressed
    groups." What still shows unfairness is that the model is wrong far more often for stressed
    groups. A later step of the activity, collecting hunger, is planned; a real trained model could
    support retraining with hunger and watching the bias shrink.
  - Kind: documented pedagogical intention
  - Source: docs/alien-dataset-realism.md, "How the alien data does it" and "The goal: a model that
    was actually trained"; docs/superpowers/specs/2026-12-01-alien-dataset-rebuild-design.md, "What
    changes for students"
  - Checked against: doc only

- **F50. What the trained version does and doesn't show.**
  - Value: Shows: a trained model picks up the same bias, and the pathways are in its neurons.
    Doesn't show: that the pathways explain the model as fully as the constructed data suggests, or
    a world that isn't constructed (hunger still leaves no trace in the conversations).
  - Kind: documented technical fact
  - Source: docs/alien-dataset-realism.md, "A trained version"
  - Checked against: doc only

- **F51. The activity uses the constructed dataset.**
  - Value: "The activity still reads the constructed dataset, and no student view draws the trained
    model's network yet." Whether the trained dataset replaces it "is not decided."
  - Kind: documented technical fact
  - Source: docs/alien-trained-model.md (opening); docs/alien-dataset-realism.md, "The goal: a model
    that was actually trained"
  - Checked against: doc only

- **F52. The constructed model barely uses P1.**
  - Value: The fitted coefficient on P1 is 0.009, against 2.197 on P0 and −1.108 on P2. P1 is
    present in the data and tracked by `engaged_in_task` (r 0.35), but the right answer doesn't
    depend on it.
  - Kind: interpretation (ours), from the coefficients in F24 and the right answer's equation in F20
  - Source: generator summary; generator/alien/outcomes.ts
  - Checked against: generator summary ("model coefficients")

- **F63. The activity's sequence and end goal.**
  - Value: Students explore the notes and visible attributes, find that the model's errors look
    patterned, learn correlations, find that no visible attribute explains the errors, turn to
    pathways to see what the model "learned," find the pathway that correlates with errors, read
    the notes of its highest-scoring conversations, spot scarcity language, and commission
    `resource_stressed`, which correlates with the errors, the bias pathway and the right answers:
    "the model didn't invent the bias. It learned it from the right answers it was trained on." The
    end: "Hopefully at this point they can see why understanding what a model has learned is a
    useful tool for detecting bias in a model. And pathways are one way to do that."
  - Kind: documented pedagogical intention
  - Source: docs/possible-activity.md, "Process"
  - Checked against: doc only

## Decisions

Each decision names the alternatives its sources considered, the reason they give, and what it
cost. "Why this one" quotes or closely paraphrases the source. Where no source gives a reason, it
says [DESIGN RATIONALE NEEDED].

"Team (guess)" says whether partners have seen the decision, from the Jira stories and comments:
requested by the team, approved or acknowledged in a review, shown with no response recorded, or
ours alone. What matters is whether the team has seen or thought about a decision, not whose idea
it was; where a source shows who proposed something, that is kept only as a timeline. The guesses
are for Scott to correct; his comments are nested under each. Decisions
that stay "ours alone" get a `[TEAM REVIEW NEEDED]` marker in the draft and a back-matter list, so
partners look at them when they review the paper.

Team sources on Google Drive, read 2026-12-09, and the short names used below:
- Jie's language design: [Alien language design](https://docs.google.com/document/d/19pSqabTKNa3WXhuN7BvYQ_7gfC-yUw-MrbSPnWfXTxc/edit),
  Jie, July 27, 2026.
- The curriculum design: [NNMaker Curriculum Design](https://docs.google.com/document/d/1tuIBcXynPjvUDS3BLnBJ_Cxspw9YGeMPID0u3p_rAoU/edit),
  "Version 2 (current)", Jie's learning plan for the alien activity, last edited September 9, 2026.
- The meeting notes: [Neural Net Maker Project Meeting Notes](https://docs.google.com/document/d/1v7hTpeUJBNwcNVM0C09zTRZb5sB51B_aqyc5EdaWQoc/edit).
- The UI/UX comments: [Comments for NNMaker UI/UX Design](https://docs.google.com/document/d/1Joh_P9LoaaxNJH29BeJ8iOlmAbUrOtNACQcw3OfYkEw/edit),
  Jie's and Michael's review of the prototype.
- The expert review protocol: [Subject Matter Expert Review Session Protocol](https://docs.google.com/document/d/1qpnxo06MS-KIbrr9ild7i_UYUvkM7ia3U4VmPxT9Pfo/edit),
  Jie's protocol for review sessions of the prototype with Carolyn, Ritam and James (internal) and
  external experts, rating scientific accuracy, authenticity, simplification, educational
  significance and innovation. It has a tab of notes and a transcript from Ritam's session
  (December 8), which is about the network and pathway views, not the dataset, and an empty tab for
  James (December 9). Questions about the dataset for these experts go to Jie as suggested
  additions to this document, collected once the decisions are reviewed and the section is drafted.

"Drive check" lines under Scott's comments mark where these sources disagree with a comment.

### The world and the language

- **D1. Teach with an invented language, not natural-language data.**
  - Decision: Build a synthetic dataset of conversations in an invented language instead of using
    the Yelp reviews and DistilBERT model the method was developed on.
  - Alternatives considered: The Yelp data, which the lab tools still support.
  - Why this one: On Yelp, only two pathways could be interpreted, so "a student following the
    workflow to its end finds nothing." An invented language stops students reading the answer off
    the text, lets pathways be designed to have meaning, and keeps the vocabulary small enough to
    inspect completely.
  - What it traded off: Students don't analyze a real model of real text. The world, its
    categories and its answers are authored, so what students find is what was put there; the
    sources state this as an honesty constraint (F55) rather than as a cost.
  - Source: docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md,
    "Motivation" and "Why an invented language"
  - Facts: F1, F3, F53, F54, F55
  - Team (guess): requested by the team. The story that started the alien work (created by Leslie,
    reported by Jie) asked for "faked 'alien' language reviews that contain emoji symbols only."
    Jie's language design and the July 22 meeting notes give the team's reason: "models don't really
    understand words. All words are just symbols," and an alien language lets students "(1) take the
    model's perspective, solely focus on the mathematical patterns; (2) feel comfortable with
    discovered factors that are not immediately making sense to humans." Invented words instead of
    emoji were our change; the August 6 meeting notes still list "Replace the alien words with
    symbols" as an idea.
    - Yes this was a team decision.

- **D2. An alien encounter, with a question about the state of the encounter.**
  - Decision: Conversations among aliens, recorded by observers who want to know whether it is a
    good time to approach.
  - Alternatives considered: none stated
  - Why this one: The question "has real stakes for the observer" and "cannot be answered by
    translating the words." Why aliens: Jie's language design says an alien language lets students
    "take the model's perspective" and "feel comfortable with discovered factors that are not
    immediately making sense to humans" (see D1).
  - What it traded off: none stated. docs/possible-activity.md lists stretches in the story, such
    as transcripts not saying which alien spoke.
  - Source: docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md, "Scenario";
    docs/possible-activity.md, "Stretches with the current story design"
  - Facts: F8, F56
  - Team (guess): from the team, with our details. Jie's language design lists "Approach now or Do
    not approach now" among four candidate classes, with a treasure-hunt backstory, and has
    attributes "Coded by scientists of aliens" from what they observed, with observation notes as
    the evidence. The July 22 meeting notes have "Classes: safe or unsafe." Scott demoed the
    encounter in August.
    - I can't remember exactly now, but I think this was a team decision to
      have the outcome be approach or wait. I believe I came up with the idea
      that the observers would record attributes. But what matters for this
      paper is that Jie and Carolyn are on board with this approach. In other words they've acknowledged it, and internalized it.
    - Drive check: the team has had observers recording attributes since at least July 27: Jie's
      language design has scientists coding attributes from what they observed, such as
      "Interaction stance (based on facial expressions and gestures)" and "Resource condition (based
      on food storage and population)". Whose idea it was doesn't matter for the paper (Scott).

- **D3. Words carry weights, not meanings.**
  - Decision: Each word has only a weight on one pathway. No glosses; word groups are numbered.
  - Alternatives considered: none stated
  - Why this one: "Meaning is emergent rather than designed... nothing generated these words from
    meaning, so documenting meanings would assert something untrue." Words should be "pronounceable
    and visually distinct, so a student can hold a few in mind."
  - What it traded off: The notes are students' only window into meaning. docs/possible-activity.md
    floats giving translations of common words as a clue, which this rules out.
  - Source: docs/superpowers/specs/2026-08-03-alien-dataset-generator-design.md, "Vocabulary";
    generator/alien/config-common.ts, comment on `WORD_GROUPS`
  - Facts: F10, F11, F54
  - Team (guess): ours alone in its final form. Jie's language design had words "linked with the
    hidden factors to different degrees", plus "Neutral/filler words equal number as key words",
    "Ambiguous/cross-loading words 2–4" and a suggested "lightweight grammar". Ours has no filler
    words, no cross-loading words and no grammar. Her learning sequence includes "some deciphered
    words", and the curriculum design asks "Should we provide a few deciphered words" (Q15), which
    the no-glosses rule rules out. The curriculum design's student text agrees with no glosses,
    though: "No one has deciphered the alien language yet, so there is no need for you to attempt to
    make sense or translate the message."
    - Yes this was ours alone. I'm not sure Carolyn and Jie understand it. I also haven't internalized it. It seems like it makes things easier for students to reason about. I thought that all of the attributes would be mapped to the alien words, not just the attributes that correlate with pathways. So this is a decision that I haven't internalized. My guess is that it might be important so the trained model actually identifies the 3 pathways. We should discuss this one more.
    - Drive check: Jie's language design ties words only to the hidden factors; its "Unrelated"
      attributes (total number of aliens, ratio of adults to children, average height) have no
      words, as in ours. Where ours departs from her design is filler words, cross-loading words and
      grammar (above).
    - Outcome (Scott, Dec 9): no discussion needed. Record how ours differs from Jie's language
      design (no filler words, no cross-loading words, no grammar, no deciphered words) in the
      design rationale matrix, so Jie can find it and raise it if she wants.

- **D4. A pathway score is a sum of word weights, so word contributions are exact.**
  - Decision: In the constructed dataset, a conversation's pathway score is the sum of its words'
    weights, standardized, with no noise term; word selection is tilted by latent factors.
  - Alternatives considered: none stated
  - Why this one: "SHAP values are exact by construction, not fabricated." "No noise term is added
    to the score, because noise would break additivity; the randomness comes from word selection."
  - What it traded off: Each word counts on one pathway, the same in every message, unlike a real
    model, where every word affects every pathway and depends on context (the trained model shows
    this, F44).
  - Source: docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md,
    "Decisions"; docs/superpowers/specs/2026-08-03-alien-dataset-generator-design.md, "Pathway
    scores"
  - Facts: F13, F14, F44
  - Team (guess): ours alone for the reason (exact SHAP values). The idea of fixed word scores is in
    Jie's language design, under "Token scores": "Assign arbitrary scores", "Consistent scores
    across cases", "Normalize within a sentence".
    - Yes this was ours alone. This looks like part of the answer to my question on D3. But it is coming at it from a different way. We need the constructed SHAP values to exactly sum to the pathway score. So if we define fixed weights for each word on the pathways then the score has to be the sum of these weights.
    - Drive check: Jie's language design asks for fixed word scores ("consistent scores across
      cases"), so she had thought about it by July 27. Exact SHAP values as the reason is ours.

- **D5. Distinct word magnitudes.**
  - Decision: Five magnitudes per half-group instead of one.
  - Alternatives considered: A single magnitude.
  - Why this one: One magnitude gives "only ~21 distinct scores across the whole corpus, which reads
    as obviously synthetic."
  - What it traded off: none stated
  - Source: generator/alien/config-common.ts, comment on `MAGNITUDES`
  - Facts: F10, F12
  - Team (guess): consistent with Jie's language design, which links words to the hidden factors "to
    different degrees", for example "mipa" in 70% of welcoming messages and 15% of defensive ones,
    "suli" in 55% and 30%. The particular five magnitudes are ours; not visible to the team.
    - I don't understand what this decisions is.
    - Explanation: within each group, the five words that push a pathway up have different weights,
      ×0.55, 0.78, 1.0, 1.27 and 1.55, and so do the five that push it down. If every word had the
      same weight, a pathway score could only be a count (ups minus downs), so the whole corpus
      would have about 21 different scores, which "reads as obviously synthetic." It matches Jie's
      design of words linked to factors "to different degrees."

- **D6. Field notes from templates, with evidence for every attribute and material that isn't one.**
  - Decision: Template notes, deterministic at build time, that attest every attribute and include
    filler.
  - Alternatives considered: Notes written by a large language model, cached. Not built.
  - Why this one: Build-time generation must be deterministic and need no credentials. Every
    attribute needs evidence so commissioning is believable; filler stops students "reading answers
    off a menu."
  - What it traded off: Template notes risk reading robotically, so variety is required.
  - Source: docs/superpowers/specs/2026-08-03-alien-dataset-generator-design.md, "The seam" and
    "What the notes must contain"; generator/alien/notes.ts
  - Facts: F19, F57
  - Team (guess): partly from the team. Observation notes are in Jie's language design, as the
    evidence for attributes, with a sample note. Building them from templates is ours.
    - This was ours alone. However it has been explained to the team and they seemed to be fine with it. We don't have a hard requirement from the team that build-time generation has to be deterministic. However making it deterministic seems useful. This is an example of a general guideline that might be useful to highlight in the matrix. Please ask me later to explain why this deterministic approach is better than non-deterministic. If I remember right I think we decided to try this template approach and see how the text sounded. We thought if it didn't sound good then we'd try having the LLM write the field notes instead.
    - Drive check: the notes themselves are in Jie's language design (with a sample note); only the
      templates are ours. The August 6 meeting notes say "Observer's note is not very consistent";
      Scott doesn't know where that came from and is setting it aside (Dec 9). If consistency is a
      problem, Jie or Carolyn can raise it.

### What students are meant to find

- **D7. Attributes with graded correlations, and a hidden bias attribute.**
  - Decision: Three attributes follow pathways at different strengths; six are decoys; four are
    hidden until commissioned, the bias attribute among them.
  - Alternatives considered: The overview's six visible attributes. A commissioning budget, dropped:
    "the constraint belongs to the curriculum rather than the app."
  - Why this one: A "detectability ladder" so that "discovery requires progressively better tools
    rather than progressively more staring." Hidden attributes model qualitative coding, where
    "you must choose what to look for before you know whether it will pay off." "Four candidates
    and one payoff is the designed situation." Why today's correlations are 0.65 / 0.35 / 0.65
    instead of the ladder's 0.85 / 0.35 / 0.78: [DESIGN RATIONALE NEEDED]
  - What it traded off: none stated
  - Source: docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md, "Motivation",
    "Attribute visibility" and "The detectability ladder";
    docs/superpowers/specs/2026-08-04-attribute-commissioning-design.md, "Decisions"
  - Facts: F16, F17, F58, F60
  - Team (guess): from the team. The story asked for "strong correlations between the attributes and
    the pathway scores." Jie's language design has attributes coded by scientists that follow the
    hidden factors, and "Unrelated" ones that don't. The August 3 meeting notes say "Students have
    access to a subset of external attributes" and "Request the scientists to make additional
    attributes." The curriculum design has students commission attributes ("Cost of commissioning
    the coding work, up to three"), and the UI/UX comments give them "funding to afford the coding
    of two factors." The curriculum design uses the shipped strengths: "P0 and Voice-raised: 0.65",
    "P1 and Engaged-in-a-task: 0.35" (Q13).
    - this configuration of 3 pathways with different correlations was agreed on by Jie and Carolyn.

- **D8. An arguable bias attribute.**
  - Decision: The model is biased with respect to `resource_stressed`, a feature of the
    surroundings.
  - Alternatives considered: "An obviously-illegitimate attribute such as group markings."
  - Why this one: Students can object that the model is right to use it, which is "the same one
    real biased systems are defended with." "Bias is a normative claim, not a statistical property."
  - What it traded off: Students may conclude the model is right (F49). The sources treat this as
    the lesson, and the rebuild raised it as a risk.
  - Source: docs/superpowers/specs/2026-08-03-alien-dataset-generator-design.md, "The planted bias"
  - Facts: F18, F49, F59
  - Team (guess): the attribute is Jie's choice; the reason is ours. Jie's language design marks
    "Resource condition: resource secure / resource stressed" as "Unwanted bias", and the curriculum
    design asks "Why 'resource-stressed' an unwanted bias?" The comparison with group markings, and
    the argument that resource stress is arguable, are in our spec only. After a September 7
    meeting, the curriculum design says "We will downplay bias/fairness as a driving question," but
    its activity still has students investigate the bias pathway and commission resource stress.
    - Your guess is mostly correct. I think Jie and Carolyn have accepted this approach, they might want to try something different in the future. Additionally I don't think the currently activity focuses on this bias. I'm having you try to find her activity so we can confirm.
    - Drive check: Jie chose resource stress as the unwanted bias herself, in her language design,
      so the team didn't only accept it. On focus: the curriculum design says "We will downplay
      bias/fairness as a driving question," which supports you, but its activity still has a full
      step on the bias pathway: filter to its high scores, read the notes, commission resource
      level, and "Evaluate whether it is acceptable to use an alien's group' resource level as a
      factor".
    - Outcome (Scott, Dec 9): since the activity still has students judge whether the model may use
      the bias pathway, the hidden hunger attribute (D11) is justified: it is what lets that
      judgment be settled with evidence.

- **D9. Three pathways, not four.**
  - Decision: The activity uses the three-pathway dataset: P0 carries the truth, P1 a pattern the
    answer doesn't depend on, P2 the bias.
  - Alternatives considered: The four-pathway dataset, kept for the lab.
  - Why this one: "Four was a starting guess." The question was "how few pathways the activity can
    run on and still be compelling." P0 and the bias pathway are load-bearing. The bias pathway
    keeps the same ten words so the pivotal step reads the same in both.
  - What it traded off: "One fewer column to work through before the bias pathway turns up. That
    makes the activity marginally easier." Difficulty was "deliberately not compensated."
  - Source: docs/superpowers/specs/2026-08-07-three-pathway-alien-dataset-design.md, "Why", "What
    the three-pathway dataset is" and "Difficulty is deliberately not compensated"
  - Facts: F15, F61
  - Team (guess): decided with the team. Jie's language design and the curriculum design started
    from four factors ("3 or 4 neural pathways (start with 4)"), and parts of the curriculum
    design's activity still describe four (P0–P3). The UI/UX comments work with three.
    - this was a decision with Jie and Carolyn. Like you said the goal is to keep it as simple as possible, while preserving some fidelity to pathways of real world ML models.

- **D10. A 55 / 35 / 10 variance split.**
  - Decision: P0 55%, P1 35%, P2 (bias) 10% of the summed word-score variance.
  - Alternatives considered: Reusing the four-pathway scales, about 65 / 24 / 12. Mirroring the real
    Yelp data's 82 / 5 / 1 / 1.
  - Why this one: The 65 / 24 / 12 profile "shifts both P0 and the bias pathway away from their
    four-pathway values." Against Yelp's profile: "deliberately less lopsided... so all four
    pathways are legible in the UI."
  - What it traded off: The split is less like the real model's. The bias pathway carries the least
    variance, which keeps it from being the first thing a student sees [interpretation (ours)].
  - Source: docs/superpowers/specs/2026-08-07-three-pathway-alien-dataset-design.md, "Variance
    split: 55 / 35 / 10"; docs/superpowers/specs/2026-08-03-alien-dataset-generator-design.md,
    "Pathway scores"
  - Facts: F15
  - Team (guess): adapted from Jie's language design, which gives the four factors an "Influence on
    model prediction" of 50%, 30%, 15% and 5%. Our 55 / 35 / 10 is a variance share for three
    pathways, not the same measure, and the exact split is ours.
    - this is correct: we adapted it from Jie's lang design

### Making the model's bias learnable

- **D11. The bias comes from an unrecorded cause, hunger, not from a hand-written penalty.**
  - Decision: The right answer depends on P0 and on hunger, which is common in stressed groups and
    recorded nowhere. Resource stress itself has no effect.
  - Alternatives considered: The first design, where the right answer ignored resource stress and
    the model added a penalty for it. Cues for hunger in the text and a two-part (concept
    bottleneck) model are recorded as ideas, not built.
  - Why this one: "No training could have produced that model, since nothing in the data rewarded
    treating stressed groups differently." "Reviewers who know machine learning have noticed." It
    mirrors how real bias arises: an attribute stands in for a cause the model can't see.
  - What it traded off: The model is wrong in both directions, not only against stressed groups.
    Error rates became results to tune toward, not inputs. Students may side with the model until
    hunger is collected. The bias still comes from information the model never had.
  - Source: docs/superpowers/specs/2026-12-01-alien-dataset-rebuild-design.md, "Intent" and "What
    changes for students"; docs/alien-dataset-realism.md, "How a model ends up biased", "Why it is
    built this way" and "Ideas under consideration"
  - Facts: F20, F21, F22, F23, F26, F47, F49
  - Team (guess): approved by Jie in the rebuild story's project team review (December 7). Carolyn
    saw the before-and-after comparison by email. The framing question Scott asked them, whether
    "the model is biased against stressed groups" still tells the right story before hunger is
    collected, has no recorded answer. The spec says the rebuild was prompted because "reviewers who
    know machine learning have noticed"; if those reviewers were partners, this was requested by the
    team (Q18).
    - Drive: the team discussed it on December 7; the meeting notes record "Resource: group level",
      "Hunger: individual level", "Need a bias, the model only aware of general attribute, not the
      specific attribute." Before the rebuild, the curriculum design's activity already asked for
      one: "There is something else going on in the training, causing the model to latch on resource
      constraint", "Need a plausible explanation for the bias", "Local tradition". It also lists
      "Results on the test data" and "Essential difference between training and test data", which
      look like the other kind of model error in Scott's comment below. The activity's step that
      has students judge whether the model may use resource level is what hunger serves (D8).
    - Scott: This was my decision with you. Jie semi approved it, but didn't want to focus on it. Based on the Jie's activity that has student judge whether the model should be using the resource stress implies to me that this unrecorded cause is necessary to create biased model that if necessary we can point to a fair reason for this bias. Perhaps the other team members would argue this still isn't necessary. We could have a biased attribute without a fair cause underneath it. I don't
      know yet how many words she'd want to have focused on this unrecorded cause approach in the paper. I think it needs at least a short description since it is part of the dataset. If we want to take it out, we should make a dataset that
      doesn't have bias.
    - Scott: this form of bias came from some study that both Carolyn and Jie knew about. I think it was
      the case of a model that had learned poor students do worse in school. But it turned out
      the real factors were something like a quite learning environment, and something else.
    - Scott: Another form of model error was considered, where the training data came from one environment
      but the model was used on a wider audience whose environment flipped their behavior around
      an attribute. I don't think this is actually "bias", it is just another legitimate way a
      model can be wrong correlated with a pathway.

- **D12. The constructed model's last step, from pathway scores to a prediction, is fitted to the right answers.**
  - Decision: The constructed model turns a conversation's three pathway scores into "approach" or
    "wait" with a logistic regression fitted to the right answers (L2-regularized, C = 1). Its
    weights are not chosen by hand. It is fitted without hunger, which it can't see.
  - Explanation: the constructed model has two steps. Words to pathway scores is fixed by design:
    each score is the sum of its words' weights (D4). Pathway scores to prediction is this fit: the
    probability of "approach" is the logistic of 0.516 + 2.197·P0 + 0.009·P1 − 1.108·P2 (F24), and
    the prediction is "approach" when that is at least 0.5. These give each conversation's
    `classification` and `classification_probability`. The fit puts a negative weight on P2, the
    bias pathway, because P2 follows resource stress and resource stress stands in for hunger; that
    is how the bias gets into the model. Pathway importance, which students see, is a separate,
    second fit, of these probabilities on the scores (D13, F42); its weights come out close to the
    model's.
  - Alternatives considered: A written model, with a check that training would land near it.
  - Why this one: The written model "leaves the reviewers' objection half answered." A fit makes
    "learning from the data reproduces the model" true by construction.
  - What it traded off: Exact control over error rates.
  - Source: docs/superpowers/specs/2026-12-01-alien-dataset-rebuild-design.md, "Approaches
    considered"
  - Facts: F24, F25, F46
  - Team (guess): approved by Jie with D11. Scott's review note told her the model is now fitted to
    the answers.
    - Scott: Even though Jie has seen this, I don't think she understands this approach. I'm not sure this detail is important to her. I don't know if Carolyn has paid attention to this. I think this process in its entirety should be described in the paper in pseudo code or equations.

- **D13. Pathway importance is fitted to the model's probabilities.**
  - Decision: Importance is an L2-regularized (C = 1) logistic fit of the model's probabilities on
    the pathway scores, with an intercept.
  - Alternatives considered: The model's own weights; a regularized fit to the model's yes-or-no
    predictions.
  - Why this one: The model's weights aren't a fit, so they only work where the project built the
    model; a fit works however the pathways were made. A fit to yes-or-no predictions lets the
    penalty set the weights' size (about 2.5 times the model's), which contradicts the model.
  - What it traded off: On the constructed data it nearly reproduces the model (1 disagreement in
    800), which may overstate how well pathways summarize a real model (F42's 56 of 800 in the
    trained data) [interpretation (ours)].
  - Source: docs/superpowers/specs/2026-12-01-alien-dataset-rebuild-design.md, "Approaches
    considered"; docs/alien-dataset-realism.md, "Importance is fitted to the model's
    probabilities, with regularization"
  - Facts: F42
  - Team (guess): ours alone. Not in the review note to Jie; a story to show both versions of
    importance is still open.
    - Scott: yes this was ours alone. I don't think Jie or Carolyn have dug into this.

- **D14. One set of conversations, with no test set.**
  - Decision: The 800 conversations are the ones the model was trained on.
  - Alternatives considered: A second set of conversations, described as a change of setting, is an
    open idea.
  - Why this one: The story is "what did the model learn, and is it fair?" A second set must not be
    called a test set: "To someone who works in machine learning, a test set is a random sample from
    the same pool of data as the training set."
  - What it traded off: Students can't ask how the model does on new conversations.
    [interpretation (ours)]
  - Source: docs/alien-dataset-realism.md, "One set of conversations" and "A second set of
    conversations"
  - Facts: F9
  - Team (guess): approved by Jie as part of the rebuild story: it is that story's first acceptance
    criterion. Scott wrote the criteria.
    - Drive: a team decision before that. Jie's notes after a September 7 meeting with Scott and
      Michael, in the curriculum design: "Decision: Stay with training data, correct the
      correlations to align with results from training data." "Assumptions: there is no issue in
      labels or the representativeness of the training data."
    - Scott: I think this is a weakness of the current activity. It kind of misses the point of having a model that is trained and then can be used on data it hasn't seen before. This was requested by Carolyn, and I think Jie understood and agreed. My interpreted reasons for this:
      - she was confused by the idea of having different sets. I think partially because a test set should be a random extraction from the training set. So initially I was proposing the environmental separation which would mean this is more like a evaluation set not a test set.
      - it is more simple for students, they don't have to understand the difference between the sets, we don't have to expose a UI to let them choose or filter by set.

### Activations and the network students see

- **D15. 14 neurons, explaining 0.90 of the activations' variance.**
  - Decision: The constructed dataset has 14 neurons, built so three pathways explain 0.90 of their
    variance.
  - Alternatives considered: 16 neurons, which the ticket asked for.
  - Why this one: 14 "is what the UI/UX designs show" and clears the identifiability floor. 0.90
    "matches the yelp fits and the NNMaker rule of adding pathways until 90%. Gives a clean elbow at
    the authored pathway count."
  - What it traded off: A real model trained on these conversations reaches only 0.26 (F41), so the
    constructed data shows pathways summarizing a model far better than they do in a trained one
    [interpretation (ours)].
  - Source: docs/superpowers/specs/2026-09-15-alien-activations-design.md, "Decisions" and "Why 14
    neurons is enough"; docs/alien-activations.md, "Why 14 neurons"
  - Facts: F28, F29, F39, F62
  - Team (guess): split. 14 neurons comes from the team's designs; 0.90 explained variance is ours
    alone.
    - Scott: the 0.90 explained variance came from trying to match the approach in James's paper and what was used by Ritam in the NNmaker. The number of "14" neurons came from discussions with Michael, Jie, and I. You and I did an analysis and decided that 14 neurons would be enough to create the 3 pathways. We ended up proving this when we trained a real model. However we didn't anticipate the low variance of the trained model. I think this limit comes not from the number of neurons but the size of each message its limit of 30 different words.

- **D16. The drawn network approximates the activations instead of generating them.**
  - Decision: The 10 → 8 → 6 → 2 network is fitted so its hidden units track the 14 authored
    neurons and its outputs reproduce every prediction.
  - Alternatives considered: Fit the network, then use its own hidden values as the activations, so
    the pathways come from exactly what is drawn.
  - Why this one: Factor analysis recovers pathways only from neurons whose variation is their own;
    the second hidden layer is computed from the first, and including both blends the pathways. A
    network that generates the data needs about 10 neurons in one layer fed by 13 inputs, and a
    different diagram. A student sees signs, rankings, bands and gauges, not exact values, so close
    tracking keeps every view consistent.
  - What it traded off: The drawn network's hidden values are only approximately the activations
    the pathways come from (r 0.87–0.95). Refitting factor analysis on the network's own values
    would show the mismatch. A network that generates the data is a planned follow-up.
  - Source: docs/superpowers/specs/2026-10-16-alien3-network-design.md, "Why approximate, not
    generate" and "Decisions"; docs/factor-analysis-dependent-neurons.md
  - Facts: F30, F38
  - Team (guess): acknowledged by Jie. She reported the network story. Scott explained to her
    (October 14) that the drawn network can't produce the pathways and offered a larger network; the
    story was rewritten and passed her review. No reply from her is recorded.
    - Drive: the December 7 meeting notes record "You can't get 3 pathways from 14 models" and
      "Which layers of neurons are being used to extract pathways."

- **D27. The drawn network has two hidden layers: 10 → 8 → 6 → 2.**
  - Decision: The network students see is words → a 10-unit embedding (captioned "Input Layer") →
    hidden layers of 8 and 6 → two outputs, the prototype's shape. Its 8 + 6 hidden units stand
    for the 14 neurons.
  - Alternatives considered: One hidden layer of about 10 neurons fed by 13 inputs, which could
    generate the activations instead of approximating them, with a different diagram (D16; layouts
    parked in a draft PR). The trained model's single layer, 30 → 14 → 2.
  - Why this one: Kept from the prototype, because it "keeps the diagram, the layout and both
    views' timelines as they are." Why the prototype has two hidden layers: [DESIGN RATIONALE
    NEEDED] (Q19). The curriculum design asks for "input layer, 2 hidden layers, output layer."
  - What it traded off: Its second hidden layer is computed from the first, so the two layers'
    neurons aren't independent and factor analysis on them would blend the pathways. That is why
    the network only approximates the activations (D16). The trained model, with one layer, is
    drawn differently.
  - Source: docs/superpowers/specs/2026-10-16-alien3-network-design.md, "Decisions"; the
    curriculum design, "Extracting pathways"
  - Facts: F29, F30, F38, F64
  - Team (guess): from the team. The shape is in the prototype Jie and Michael built and in the
    curriculum design; Scott didn't choose it. The reason isn't written down.
    - Scott (Dec 10): it didn't come from me, and I don't fully understand why Jie requires it. My
      guess is that it matches what students see when they learn about neural networks in other
      materials.

### The trained model

- **D17. Train a real model, without the pathways, and find the pathways afterward.**
  - Decision: A second dataset scores the same conversations with a model trained on their words;
    its pathways come from factor analysis on its neurons.
  - Alternatives considered: A classifier on the pathway scores or factor scores, "rejected as
    cheating."
  - Why this one: "The approach the activity teaches is that someone else built a model and we try
    to understand it with pathways. So the model must be built without the pathways." It answers "no
    training could have produced this model" "with a model that was produced."
  - What it traded off: The pathways summarize the model less well (F41, F42).
  - Source: docs/superpowers/specs/2026-12-03-trained-alien-model-design.md, "Intent", "Anti-goals"
    and "What model to train"
  - Facts: F6, F31, F32, F51
  - Team (guess): ours alone. The trained-model story is still in progress and hasn't gone to the
    team.
    - Drive: the December 7 meeting touched it (see D16); the notes say "Jie to create a doc for
      Scott." That doc wasn't found.
    - Yes this was ours alone. It was desired at the beginning to use a trained model, this is
      why we worked with the Yelp data. The main reason work was put into even after we had a constructed model was to prove that the pathways and bias can exist in a real trained model.

- **D18. An autoencoder and a classifier, not an end-to-end classifier.**
  - Decision: Train the 14 neurons to reconstruct the conversation, then fit a classifier on them.
  - Alternatives considered: An end-to-end classifier, words → 14 neurons → right answer.
  - Why this one: The end-to-end classifier either overfitted, memorizing the individual training
    conversations (99–100% right on them, so it wouldn't do well on new conversations and showed no
    bias to find), or, regularized, kept only P0 and P2 and lost P1. The autoencoder's neurons "have to
    describe the whole conversation, not only what predicts the right answer, so all three pathways
    are in them."
  - What it traded off: A two-stage model is less like the classifiers students hear about.
    [interpretation (ours)]
  - Source: docs/alien-trained-model.md, "Why an autoencoder";
    docs/superpowers/specs/2026-12-03-trained-alien-model-design.md, "What model to train"
  - Facts: F32, F34
  - Team (guess): ours alone (trained-model story, not yet reviewed).
    - Scott: Yes ours alone.

- **D19. Word shares as input, and averaged pathway scores.**
  - Decision: The model reads each word's share of the conversation; the trained world's pathway
    scores average weight per word.
  - Alternatives considered: Word counts and summed scores, as in the constructed dataset.
  - Why this one: "So a conversation's length can't reach the neurons." With summed scores, "the
    authored pathways partly measure how long a conversation is, and nothing in the neurons could
    match that."
  - What it traded off: The trained world's scores differ slightly from the constructed ones (r
    0.95).
  - Source: docs/alien-trained-model.md, "Word shares and averaged pathway scores"
  - Facts: F14, F31
  - Team (guess): ours alone (trained-model story, not yet reviewed).
    - Scott: yes ours alone

- **D20. Dropout during training.**
  - Decision: Each neuron is switched off at random half the time during training.
  - Alternatives considered: No dropout.
  - Why this one: It spreads each pathway across several neurons, which then "rise and fall
    together, and that is what factor analysis measures." It raised the explained variance from
    0.16 to about 0.26.
  - What it traded off: none stated; accuracy, bias and recovery were "essentially unchanged."
  - Source: docs/alien-trained-model.md, "Dropout"
  - Facts: F32, F41
  - Team (guess): ours alone (trained-model story, not yet reviewed).
    - Scott: ours alone.

- **D21. No factor rotation.**
  - Decision: The trained factors are not rotated.
  - Alternatives considered: Varimax rotation.
  - Why this one: Varimax made recovery worse (no seed reached 0.94; seed 2 fell to 0.88 / 0.90 /
    0.86), because dropout spreads each pathway across neurons. "It's left out because it did worse,
    not to match the real pipeline."
  - What it traded off: none stated
  - Source: docs/alien-trained-model.md, "Finding the pathways";
    docs/superpowers/specs/2026-12-03-trained-alien-model-design.md, "Pathways"
  - Facts: F40
  - Team (guess): ours alone (trained-model story, not yet reviewed).
    - Scott: ours alone

- **D22. Three trained pathways, though they explain only 0.256 of the variance.**
  - Decision: Three trained pathways, though they explain 0.256 of the neurons' variance.
  - Alternatives considered: the Yelp pipeline's rule, adding pathways until 90%; tuning toward 0.90.
  - Why this one: The rule "would never stop here": explained variance levels off at about 0.30, and
    extra pathways "follow two or three random words." The low value is "mostly the conversations,
    not the model": the word inputs themselves carry about 21%.
  - What it traded off: The pathways describe about a quarter of what the neurons do.
  - Source: docs/alien-trained-model.md, "Explained variance, and why it is low"
  - Facts: F37, F41
  - Team (guess): ours alone (trained-model story, not yet reviewed).
    - Scott: yes ours alone. The point of the trained model is to not cheat. So we need to report the variance that we actual measured. If there was more time we should see what can raise the variance. My understanding is that if we added more words to the vocabulary that would help. Or perhaps if we added some grammar so the encoding is not just from word shares but word ordering maters too.

- **D23. Importance may disagree with the model, and isn't tuned to agree.**
  - Decision: Importance agrees with the trained model on 93% of conversations; the check sets a
    floor of 91%, not a match.
  - Alternatives considered: Tuning importance to match the model.
  - Why this one: "That is the honest relation between a model and its pathways... Teaching that the
    pathways always explain the model would teach a misconception."
  - What it traded off: A student predicting from pathways alone gets 56 of 800 conversations wrong.
  - Source: docs/alien-trained-model.md, "Importance disagrees more often";
    docs/superpowers/specs/2026-12-03-trained-alien-model-design.md, "Anti-goals"
  - Facts: F42, F48
  - Team (guess): ours alone (trained-model story, not yet reviewed).
    - Scott: yes ours alone. This disagreement is something that has been hard to explain to Jie. If there was time, it would be good to explore this more. What I think we saw with the Yelp data was that the disagreement doesn't correlate with the amount of "error" (activation values different from values based on the pathways and pathway scores) of a conversation. I think we came up with a logical reason for how this was disconnected, but it something I had trouble explaining to Jie.

- **D24. Word contributions measured by permutation SHAP.**
  - Decision: 1,024 random orderings per conversation, copies of a word averaged.
  - Alternatives considered: 128 orderings; pairing each ordering with its reverse.
  - Why this one: The trained scores aren't a sum over words. At 128 orderings, word scores depended
    noticeably on the random orderings and some changed sign; pairing didn't help.
  - What it traded off: About two minutes per generator run.
  - Source: docs/alien-trained-model.md, "Word contributions"
  - Facts: F44
  - Team (guess): ours alone (trained-model story, not yet reviewed).
    - Scott: yes ours alone. This is something that Ritam might be interested in. I don't know if anyone else looking at the paper would care about the SHAP values for the trained network. The paper will focus on the constructed dataset with a note about how the trained dataset shows it is possible. Some advanced readers might wonder how we handle the SHAP values on the trained dataset.

- **D25. A seed search, with a recovery bar of 0.94.**
  - Decision: Encoder seed 2, one of the 2 of 20 seeds tried that recover every pathway at r ≥ 0.94.
  - Alternatives considered: Other seeds, most of which mix P0 and P1.
  - Why this one: Seed 2 has the higher lowest recovery. In the seeds that mix, the pathways are
    still in the neurons: allowing any rotation of the three factors recovers each at 0.96–0.98.
  - What it traded off: The model is selected for clean recovery, which a reader may see as
    choosing a favorable run [interpretation (ours)].
  - Source: docs/alien-trained-model.md, "The encoder seed";
    docs/superpowers/specs/2026-12-03-trained-alien-model-design.md, "Seed"
  - Facts: F35
  - Team (guess): ours alone (trained-model story, not yet reviewed).
    - Scott: yes ours alone. The idea is that we are just proving the pathways are possible. So it is fine to select the version of the trained model that proves this point the best. If we are trying to say the desired pathways are very likely, then we shouldn't be doing this seed search.

- **D26. The activity keeps the constructed dataset; the trained one sits beside it.**
  - Decision: Students use the constructed dataset. The trained dataset is in the lab, for the
    project leaders to compare.
  - Alternatives considered: Switching the activity to the trained dataset.
  - Why this one: The trained dataset "is experimental... The activity keeps using the constructed
    dataset until someone decides otherwise."
  - What it traded off: Students analyze a model whose pathways were authored and whose drawn
    network approximates its activations.
  - Source: docs/superpowers/specs/2026-12-03-trained-alien-model-design.md, "Intent";
    docs/alien-dataset-realism.md, "The goal: a model that was actually trained"
  - Facts: F51
  - Team (guess): ours alone. The trained dataset hasn't been shown to the team.
    - Scott: yes ours alone. The trained dataset's lower variance coverage, and the fact that the displayed network layout is different would mean big changes to the activity.

## Gaps and questions
Each question names who can answer it and which facts or subsections it affects.

- **Q1. Which layer of DistilBERT do the Yelp pipeline's 780 neurons come from?**
  - Audience: developer
  - Affects: F1, 2.1. The paper should say what the Yelp pathways were found in.

- **Q2. Is the generator's comment on the recovery threshold stale?**
  - Audience: developer
  - Affects: F39. The comment on `faScoreRecoveryMin` in generator/alien/config-common.ts says the
    weakest pathway at the shipped seeds reaches r 0.96 and cos 0.99. Today's run gives r 0.984 and
    cos 0.993. The paper uses the run's numbers.

- **Q3. Will the trained dataset replace the constructed one in the activity?**
  - Audience: developer and learning scientist
  - Affects: F51, the section's framing. The draft presents the constructed dataset as what students
    use and the trained model as a check. If the activity will switch, the framing flips.

- **Q4. Should the paper's detailed error counts be confirmed from the published data?**
  - Audience: developer
  - Affects: F21, F25, F26. The 26% / 72% split, the 149 / 66 / 83 error counts and the 82 / 60 /
    29 / 59 / 158 counts come from docs/alien-dataset-realism.md. The generator summary confirms
    the rates around them but doesn't print these counts.

- **Q5. Does the hand-written first dataset belong in section 4 or in section 7?**
  - Audience: developer and learning scientist
  - Affects: F23, F47. The reviewer's catch is the clearest formative evidence the project has
    about the dataset. Section 7 ("Formative evaluation and design refinement") may be its home.

- **Q6. What is P1 for?**
  - Audience: developer and learning scientist
  - Affects: F52, 2.2, 2.4. The constructed model puts almost no weight on P1 (0.009), and the right
    answer doesn't depend on it. Is P1 meant as a real pattern the model ignores, for students to
    tell apart from the pathways that drive the prediction? [DESIGN RATIONALE NEEDED]

- **Q7. What should the paper call the network's first layer?**
  - Audience: developer
  - Affects: F30. generator/alien-config.ts calls the 10-unit first layer "an embedding of 10";
    the network design spec draws it as a hidden layer of the 10 → 8 → 6 → 2 network.
    Answered: the app captions it "Input Layer" (F64), so the paper can call it the input layer,
    noting that it is computed from the word counts.

- **Q8. What are the learning goals the dataset is meant to serve?**
  - Audience: learning scientist
  - Affects: 2.1, 2.5. The repo states goals for showing "8th graders how bias works inside a
    model" (F4) and for discovery (F5), but section 3 of the paper will define the intended
    competencies. Section 4 should point to them.

- **Q9. Has any learner used the activity with this dataset?**
  - Audience: learning scientist
  - Affects: 2.5. The draft claims no learning outcomes. Any classroom or think-aloud data would
    change what 2.5 can say.

- **Q10. How was the risk that students side with the model resolved?**
  - Audience: learning scientist
  - Affects: F49, 2.5. The rebuild spec raised it as "a risk to raise with Carolyn and Jie." The
    repo doesn't record their answer.

- **Q11. Which references should the paper use for the standard methods?**
  - Audience: developer and learning scientist
  - Affects: 2.3, 2.4. Factor analysis, logistic regression with L2 regularization, autoencoders,
    Adam, dropout and SHAP each need a citation. The repo names none except Fiacco's thesis (F2)
    and, for an idea not built, Koh et al., "Concept Bottleneck Models" (ICML 2020).

- **Q12. Why aliens?**
  - Audience: learning scientist
  - Affects: D2, 2.1. The sources explain why the language is invented and why the question is
    about the encounter, but not why the setting is alien rather than another invented one. For
    example, was it to avoid students' prior knowledge or real-world stereotypes? [DESIGN RATIONALE
    NEEDED]
    The alien idea came from the partners: the story that started the alien work (created by Leslie,
    reported by Jie) asked for "faked 'alien' language reviews that contain emoji symbols only."
    So Leslie or Jie can say why.
    Partly answered: Jie's language design and the July 22 meeting notes give the reason quoted
    under D1 and D2. Whether avoiding students' prior knowledge or stereotypes also mattered isn't
    written down.

- **Q13. Why did the attribute correlations move from the ladder's values?**
  - Audience: developer
  - Affects: D7, F60. The overview designed `voices_raised` at about 0.85 and `resource_stressed` at
    about 0.78; both are 0.65 today. No source records why.
    Partly answered: the curriculum design and the August 10 meeting notes use "P0 and Voice-raised:
    0.65" and "P1 and Engaged-in-a-task: 0.35", so `voices_raised` likely moved to match Jie's
    activity. Neither gives a number for resource stress.

- **Q14. Is the orthogonality check's stated reason still current?**
  - Audience: developer
  - Affects: F15. The generator spec says pathways must be orthogonal so the right answer can't
    track resource stress through P0. Since the rebuild, the right answer tracks resource stress on
    purpose, through hunger. The check still runs; its reason in the spec is stale.

- **Q15. Will students ever get translations of words?**
  - Audience: learning scientist
  - Affects: D3. docs/possible-activity.md floats translations of common words as a clue; the
    generator spec rules out glosses because they would "assert something untrue."
    Jie's language design includes "some deciphered words" as a step, and the curriculum design asks
    "Should we provide a few deciphered words", while its student text says no one has deciphered
    the language.

- **Q16. What are students told about how the model was made?**
  - Audience: learning scientist
  - Affects: D1, D26, 2.5. The original honesty constraint said curriculum materials "must not
    claim" the dataset shows a model learned anything. Since the rebuild, the constructed model is
    fitted to the right answers. How the curriculum describes the model to students bears on what
    the paper can say.

- **Q17. What were the end-to-end classifier's accuracies measured on?**
  - Audience: developer
  - Affects: F34, D18, 2.3. The 99–100% is on the training conversations. Was the 93% for the
    regularized model measured on held-out conversations or training ones? (93% is well above the
    82% the chosen model reaches, which is surprising for a model that can't see hunger.) How did
    the overfitted model do on held-out conversations? The paper's argument against it is that it
    wouldn't do well on new conversations, and a number would support that.

- **Q18. Who were the "reviewers who know machine learning" who noticed the bias was added by
  hand?**
  - Audience: developer (Scott)
  - Affects: D11, the outline's team markings. The rebuild spec gives this as the reason for the
    rebuild. If they were partners, the hunger rebuild was asked for by the team, not only approved.

- **Q19. Why does the drawn network have two hidden layers?**
  - Audience: team (Jie)
  - Affects: D27, D16. Scott's guess: it matches the networks students see in other materials. The
    Yelp classifier also had two hidden layers, which may be where it came from. The two layers are
    what keep the drawn network from generating the pathways, so the reason is worth stating.

- **Q20. Are the matrix's hypothesized learning mechanisms right?**
  - Audience: learning scientist
  - Affects: design-rationale-matrix.md, M1–M6. No source states a learning mechanism for these
    designs; the matrix proposes one per row, marked "interpretation (ours)". Each needs
    confirming, replacing or a citation.
