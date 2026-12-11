# Design rationale matrix: dataset and model rows

These are the rows for the dataset and the computational model (section 4). Section 5 adds the
rows for the visualizations. Ids refer to [section-4-facts.md](section-4-facts.md). A purpose or
mechanism no source states is marked `interpretation (ours):` and is covered by Q20, for the
learning scientist.

**A general guideline behind several rows: the dataset is built deterministically.** Every build
from the same configuration gives the same conversations, notes, model and network, with no network
access or credentials (F19). The team never required this; the developers adopted it as useful
(Scott, D6). [DESIGN RATIONALE NEEDED: Scott to explain why a deterministic build is better than a
non-deterministic one.]

**How the vocabulary differs from Jie's language design (for Jie, D3).** Her July 27 design had
words linked to the hidden factors "to different degrees," plus neutral filler words as many as the
key words, 2–4 ambiguous words loading on more than one factor, a suggested lightweight grammar,
and "some deciphered words" as a step in the activity. The built vocabulary keeps words tied only
to the hidden factors, as hers does, but has no filler words, no words on more than one pathway, no
grammar, and no English translations. Scott suspects these choices matter for a trained model to recover three
clean pathways; that hasn't been tested.

- **M1. Pathways that students can interpret, and must discover.**
  - Design challenge: On real Yelp data only two pathways could be interpreted, so a student
    following the method "finds nothing" (F3, F53).
  - Design decision: An invented language in an alien setting, whose three pathways are authored to
    mean something; words carry weights, not meanings; three pathways, the fewest that keep the
    activity working.
  - Technical implementation: 30 invented words in three groups of ten, each weighted on one
    pathway; conversations drawn with word choice tilted by per-conversation latent factors (F10,
    F13).
  - Intended pedagogical purpose: Students can't read the answer off the text, so pathways,
    attributes and notes are their only route to an answer; every word's effect can be inspected
    (F54).
  - Hypothesized learning mechanism: interpretation (ours): opacity forces students to reason from
    the model's internal patterns rather than their own reading, the move the method asks of
    researchers. The team's version: students "take the model's perspective, solely focus on the
    mathematical patterns" (D1).
  - Supporting evidence or source: docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md;
    Jie's language design
  - Limitations: Students don't analyze a real model of real text; what they find was put there
    (F55).
  - Decisions: D1, D2, D3, D9

- **M2. A bias that a model could really have learned.**
  - Design challenge: The first dataset's bias was a hand-written penalty that no training could
    have produced, and reviewers noticed (F23, F47).
  - Design decision: The right answer depends on P0 and on hunger, which nobody recorded; the
    model is a logistic regression fitted to the right answers from the pathway scores, so it leans
    on the pathway that tracks resource stress, a stand-in for hunger.
  - Technical implementation: target = 1 if P0 − 2·hungry + 0.45 + 0.05·ε > 0; hunger at 0.65 for
    stressed groups and 0.02 for others; L2-regularized logistic fit (F20, F24).
  - Intended pedagogical purpose: The model "didn't invent the bias. It learned it from the right
    answers it was trained on" (F63).
  - Hypothesized learning mechanism: interpretation (ours): tracing an error pattern back to the
    training data shows students that bias can arise without anyone writing it in.
  - Supporting evidence or source: docs/alien-dataset-realism.md;
    docs/superpowers/specs/2026-12-01-alien-dataset-rebuild-design.md
  - Limitations: The bias comes from information the model never had; the model is wrong in both
    directions; students see only the training conversations (F25, F49, D14).
  - Decisions: D11, D12, D14

- **M3. A bias worth arguing about.**
  - Design challenge: An obviously illegitimate attribute makes bias a fact to spot, not a
    judgment to make (F59).
  - Design decision: The bias attribute is resource stress, a feature of the surroundings that a
    student can defend the model for using.
  - Technical implementation: `resource_stressed`, hidden until commissioned, correlated 0.65 with
    the bias pathway (F16, F18).
  - Intended pedagogical purpose: "Bias is a normative claim, not a statistical property"; the
    activity has students judge whether the model may use resource level (F59, D8).
  - Hypothesized learning mechanism: interpretation (ours): arguing both sides of a defensible
    attribute rehearses the argument real biased systems are defended with.
  - Supporting evidence or source: docs/superpowers/specs/2026-08-03-alien-dataset-generator-design.md;
    the curriculum design
  - Limitations: Without hunger, students may conclude the model is right (F49, Q10).
  - Decisions: D8

- **M4. Discovery that needs better tools, and coding that costs effort.**
  - Design challenge: If every pattern can be seen by eye, the correlation and pathway views have
    no work to do (F60).
  - Design decision: Attributes follow pathways at different strengths; six are decoys; four are
    hidden until commissioned, the bias attribute among them.
  - Technical implementation: Attributes cut from a latent mix of pathway score and noise, tuned by
    bisection to target correlations 0.65, 0.35, 0.65 (F16, F17).
  - Intended pedagogical purpose: "Discovery requires progressively better tools rather than
    progressively more staring"; commissioning models qualitative coding, where "you must choose
    what to look for before you know whether it will pay off" (F58, F60).
  - Hypothesized learning mechanism: interpretation (ours): choosing which attribute to commission,
    from a pathway's high-scoring notes, makes students form and test a hypothesis.
  - Supporting evidence or source: docs/superpowers/specs/2026-07-30-attributes-and-alien-dataset-overview.md;
    docs/superpowers/specs/2026-08-04-attribute-commissioning-design.md
  - Limitations: The reason the correlations moved from the original ladder isn't recorded (Q13).
  - Decisions: D7

- **M5. A network students can watch that agrees with the pathways.**
  - Design challenge: The prototype's network has two hidden layers, and factor analysis can't
    recover pathways from neurons computed from other neurons (F38, F64).
  - Design decision: Build 14 neurons from the pathways, then fit the drawn 10 → 8 → 6 → 2 network
    so its hidden units track them and its outputs reproduce every prediction.
  - Technical implementation: activations = scores × loadings + noise at 0.90 explained variance;
    the network fitted on every build, units tracking at r 0.87–0.95 (F28, F30).
  - Intended pedagogical purpose: The views students see (signs, rankings, gauges) stay consistent
    with the pathways (D16). Why two hidden layers: [DESIGN RATIONALE NEEDED] (Q19).
  - Hypothesized learning mechanism: interpretation (ours): a familiar network shape lets students
    connect pathways to what they already know about neural networks.
  - Supporting evidence or source: docs/superpowers/specs/2026-10-16-alien3-network-design.md;
    docs/alien-activations.md
  - Limitations: The drawn network's hidden values only approximate the neurons the pathways come
    from (D16).
  - Decisions: D15, D16, D27

- **M6. Defining pathway importance.**
  - Design challenge: Students need a per-pathway measure of influence on the prediction that
    matches the model.
  - Design decision: Importance is a logistic fit of the model's probabilities on the pathway
    scores.
  - Technical implementation: L2-regularized (C = 1); agrees with the constructed model on 799 of
    800 conversations (F42).
  - Intended pedagogical purpose: interpretation (ours): one number per pathway that students can
    compare.
  - Hypothesized learning mechanism: [DESIGN RATIONALE NEEDED]
  - Supporting evidence or source: docs/alien-dataset-realism.md
  - Limitations: On the trained model it agrees on only 93%, which is kept rather than tuned away
    (F48).
  - Decisions: D13

- **M7. Showing the constructed pathways could exist in a trained model.**
  - Design challenge: A constructed dataset invites the objection that a real model wouldn't
    behave this way (F46).
  - Design decision: Train a model on the same conversations without the pathways, then find
    pathways in its neurons; report what was measured; keep the activity on the constructed data.
  - Technical implementation: 30 word shares → 14 tanh neurons trained as an autoencoder, then a
    logistic classifier; seed 2 of 20 chosen because it recovers all three pathways (F31, F32,
    F35).
  - Intended pedagogical purpose: Not student-facing. It shows possibility, not likelihood (Scott,
    D25).
  - Hypothesized learning mechanism: not applicable.
  - Supporting evidence or source: docs/alien-trained-model.md
  - Limitations: Its pathways explain 0.256 of its neurons' variance, against 0.90 constructed
    (F41).
  - Decisions: D17, D22, D25, D26
