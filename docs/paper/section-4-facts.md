# Section 4 fact sheet: the alien dataset and computational model

Working notes for drafting section 4 of the NNMaker paper, "Pedagogical dataset and computational
model design." Every claim the draft makes should trace to an item here. Facts are grouped by the
Prompt tab's subsections, 2.1–2.5.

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

- **F1. The pathway method comes from the NNMaker pipeline, applied to Yelp reviews.**
  - Value: Real Yelp restaurant reviews labeled positive or negative (plus 432 GPT-written
    reviews), classified by a DistilBERT model. Factor analysis on 780 neuron activations per
    review gives 6 or 7 pathways depending on the split (`train-fa-6`, `test-fa-7`, `dev-fa-6`).
    6,427 reviews in all.
  - Kind: documented technical fact
  - Source: doc/datasets.md, "How we got here" and "Catalog"; docs/data/review-datasets.md
  - Checked against: doc only (the Yelp data is built by the separate NNMaker repository)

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

- **F34. An end-to-end classifier was tried and failed.**
  - Value: Words → 14 tanh neurons → right answer, trained together. With little regularization it
    memorized the right answers, hunger included, at 99–100% training accuracy. With
    regularization chosen on held-out conversations, 93%, and its neurons carried only P0 and P2;
    P1 was lost. Adding the attributes as extra outputs didn't bring P1 back.
  - Kind: documented technical fact
  - Source: docs/alien-trained-model.md, "Why an autoencoder"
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

- **F37. NNMaker chooses the number of pathways by explained variance.**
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
    so NNMaker's 90% rule would choose three.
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

## Gaps and questions
Each question names who can answer it and which facts or subsections it affects.

- **Q1. Which layer of DistilBERT do NNMaker's 780 neurons come from?**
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
