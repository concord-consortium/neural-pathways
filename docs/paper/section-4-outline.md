# Section 4 outline: pedagogical dataset and computational model design

The structure follows Step 2 of the paper's Prompt tab (2.1–2.5). Ids refer to
[section-4-facts.md](section-4-facts.md): F for facts, D for decisions, Q for questions.

**Naming.** The draft never names the NNMaker repository. It was built as part of this project,
so readers won't know it. The draft calls it the project's earlier pipeline on Yelp reviews. The
same goes for the repository's own names (`alien3`, `alien3-trained`, file paths) outside source
notes.

**Framing.** The constructed dataset is what students use, and the section says plainly what was
authored: the pathways, the activations built from them, and the network fitted to approximate
them. The trained model is the check: a model really trained on the same conversations recovers
the same pathways and the same bias, though its pathways summarize it less well. The decisions,
with what each traded off, are the thread through every subsection.

**Budget.** The paper allows 1,000–1,500 words. The budgets below total 1,500.

## 2.1 Why a purpose-built dataset

- Budget: 250
- Points:
  - The method: pathways as factors found by factor analysis on a trained model's neuron
    activations, after Fiacco's thesis; this project first applied it to a DistilBERT classifier of Yelp
    reviews (F1, F2).
  - The problem: only two of the Yelp pathways could be interpreted, so a student following the
    method "finds nothing," which teaches that the method fails rather than how it works (F3,
    F53).
  - What the activity needs: pathways that can be interpreted and are tied to the model's
    predictions, and that students discover rather than are told about (F4, F5).
  - Three reasons for an invented language: no reading the answer off the text, pathways designed
    to mean something, a vocabulary small enough to inspect completely (F54). Words carry weights,
    not meanings (F11).
  - What the dataset makes investigable: a model that learned a bias from a stand-in attribute,
    found through its pathways (F63).
- Decisions: D1, D3

## 2.2 The alien dataset

- Budget: 350
- Points:
  - The setting and the question: 800 recorded alien conversations with observers' field notes;
    "is now a good time to approach them?", which translation can't answer (F8, F9, F56).
  - The vocabulary and how conversations are drawn: 30 words in three groups of ten, each weighted
    on one pathway; word choice tilted by per-conversation latent factors; 3–6 turns, 12–40 words
    (F10, F13).
  - Three authored pathways and their roles: P0 carries the right answer, P1 a pattern the answer
    doesn't depend on, P2 the bias; 55 / 35 / 10 of the variance (F14, F15, F61, F52).
  - Nine observer attributes: three follow pathways at chosen strengths, six are decoys, four are
    hidden until a student "commissions" them, the bias attribute among them (F16, F17, F58, F60).
  - The bias attribute is arguable: resource stress describes the surroundings, and students can
    defend the model for using it (F18, F59).
  - The right answer, with its equation: P0 and hunger, which nobody recorded; resource stress
    itself has no effect, but hungry groups are mostly stressed ones, so the right answers lean
    against them (F20, F21, F22).
  - One representative conversation and its note, taken from the published data.
- Decisions: D2, D7, D8, D9 (one clause), D11

## 2.3 The models

- Budget: 300
- Points:
  - The constructed model: a regularized logistic regression fitted to the right answers from the
    three pathway scores; 81% accurate, wrong for 37% of stressed groups and 11% of the others,
    and wrong in both directions (unfair and unsafe) (F24, F25, F26, F27).
  - Why it is fitted, not written: the first, hand-written version couldn't have come from
    training, and a reviewer saw it (F23, F47).
  - The constructed activations: 14 neurons built from the pathways plus noise, at 0.90 explained
    variance to match the Yelp fits (F28, F29, F62).
  - The network students see: 10 → 8 → 6 → 2, fitted to approximate the 14 neurons and reproduce
    every prediction, because a network whose layers feed each other can't give factor analysis
    independent neurons (F30, F38).
  - The trained model: 30 word shares → 14 tanh neurons, trained as an autoencoder, then a
    classifier; built without the pathways, because the activity's stance is that someone else
    built the model; 82% accurate, with the same bias (F6, F31, F32, F33).
  - Why an autoencoder: an end-to-end classifier overfitted, memorizing the individual training
    conversations, so it wouldn't do well on new ones; regularized, it lost P1 (F34).
  - Students use the constructed dataset (F51).
- Decisions: D12, D15, D16, D17, D18, D26

## 2.4 Identifying pathways

- Budget: 300
- Points:
  - The computational definition, with the projection and reconstruction equations: loadings,
    pathway scores, noise variance, explained variance (F36). The Yelp pipeline adds pathways until
    they explain 90% of the variance (F37).
  - The assumption that no neuron is computed from another, and what it implies for which neurons
    go in (F38).
  - Constructed: factor analysis on the 14 neurons gives back the authored pathways (r ≥ 0.98), with
    a clean elbow at three (F39).
  - Trained: three factors on the 14 trained neurons recover the authored pathways at r 0.97–0.98,
    but explain 0.256 of the neurons' variance; the 90% rule would never stop (F40, F41).
  - Pathway importance: a fit of the model's probabilities on the pathway scores; agrees with the
    constructed model on 799 of 800 conversations, the trained model on 744 (F42).
  - Definition against interpretation: a pathway is a pattern of co-varying neurons; students link
    it to meaning by correlating it with attributes (F43), and a correlation of 0.65 leaves most
    of the pathway unexplained (F45).
- Decisions: D13, D22

## 2.5 Affordances and limitations

- Budget: 300
- Points:
  - What the coordinated design is intended to let students investigate: a bias they can trace
    from the model's errors to a pathway, to the notes, to an attribute, to the training data
    (F46, F63).
  - The central trade-off, authenticity against interpretability: the constructed dataset
    guarantees pathways that mean something and a bias that can be found; the trained model shows
    the real relation is looser (F41, F42, F50).
  - Choices made to avoid teaching misconceptions: importance's disagreements kept; explained
    variance reported as measured (F48).
  - Limitations: the world is authored; hunger leaves no trace in the conversations, so the bias
    comes from information the model never had; students may side with the model until hunger is
    collected (F49, F50).
  - What is intended is not demonstrated: no learner data yet (Q9). The formative evidence is
    expert review of the dataset itself (F47).
- Decisions: D23

## Decisions ranked

Most interesting to the paper's readers first. "Main text" decisions appear in the draft;
"held" decisions go to the draft's held list with their suggested home.

"Team (guess)" says whether partners have seen each decision, from the Jira stories and comments:
requested by the team, approved or acknowledged in a review, shown with no response recorded, or
ours alone. The guesses are for Scott to correct. Decisions that stay "ours alone" get a
`[TEAM REVIEW NEEDED]` marker in the draft and a back-matter list, so partners look at them when
they review the paper.

- **D11. The bias comes from an unrecorded cause, hunger.**
  - Why it matters to readers: It shows how to build a bias that a model could really learn,
    through a stand-in attribute, which is how bias arises in real systems.
  - Placement: main text
  - Team (guess): approved by Jie in the rebuild story's project team review (December 7). Carolyn
    saw the before-and-after comparison by email. The framing question Scott asked them, whether
    "the model is biased against stressed groups" still tells the right story before hunger is
    collected, has no recorded answer. The spec says the rebuild was prompted because "reviewers who
    know machine learning have noticed"; if those reviewers were partners, this was requested by the
    team (Q18).

- **D1. An invented language, not natural-language data.**
  - Why it matters to readers: The core move. It explains why the project departs from authentic
    data, and the cost of doing so.
  - Placement: main text
  - Team (guess): requested by the team. The story that started the alien work (created by Leslie,
    reported by Jie) asked for "faked 'alien' language reviews that contain emoji symbols only."
    Invented words instead of emoji were our change.

- **D17. Train a real model without the pathways, and find them afterward.**
  - Why it matters to readers: It answers the obvious reviewer objection to a constructed dataset,
    and states the activity's stance on what interpretability is.
  - Placement: main text
  - Team (guess): ours alone. The trained-model story is still in progress and hasn't gone to the
    team.

- **D26. The activity keeps the constructed dataset.**
  - Why it matters to readers: Readers need to know which model students actually see.
  - Placement: main text
  - Team (guess): ours alone. The trained dataset hasn't been shown to the team.

- **D8. An arguable bias attribute.**
  - Why it matters to readers: A pedagogical choice specific to AI ethics education: bias as a
    normative claim students argue about.
  - Placement: main text
  - Team (guess): seen, not discussed. Jie and Carolyn saw the resource-stress bias in the rebuild
    review in December. Why it was chosen (that it is arguable, unlike group markings) wasn't put to
    them.

- **D23. Importance may disagree with the model.**
  - Why it matters to readers: A design choice made to avoid a specific misconception about
    interpretability methods.
  - Placement: main text
  - Team (guess): ours alone (trained-model story, not yet reviewed).

- **D22. Three pathways, with explained variance reported as measured.**
  - Why it matters to readers: The honest numbers behind the authenticity trade-off.
  - Placement: main text
  - Team (guess): ours alone (trained-model story, not yet reviewed).

- **D7. Graded correlations, and a hidden bias attribute.**
  - Why it matters to readers: It shows how the dataset is tuned so that different tools are needed
    to find different things, and how hidden attributes model qualitative coding.
  - Placement: main text
  - Team (guess): partly requested. The story asked for "strong correlations between the attributes
    and the pathway scores." Graded strengths and hidden attributes that students commission are
    ours; shown in the August demo (the demo branch was attribute-commissioning), no response
    recorded.

- **D16. The drawn network approximates the activations.**
  - Why it matters to readers: A disclosure the paper owes its readers, and a concrete case of a
    visualization constraint shaping the model.
  - Placement: main text
  - Team (guess): acknowledged by Jie. She reported the network story. Scott explained to her
    (October 14) that the drawn network can't produce the pathways and offered a larger network; the
    story was rewritten and passed her review. No reply from her is recorded.

- **D18. An autoencoder, not an end-to-end classifier.**
  - Why it matters to readers: The obvious design overfitted: it memorized the training
    conversations, so it would do poorly on conversations it hadn't seen. A familiar machine
    learning problem, and a reason readers will recognize. (It also left no bias to find.)
  - Placement: main text
  - Team (guess): ours alone (trained-model story, not yet reviewed).

- **D12. The constructed model is a fit to the right answers.**
  - Why it matters to readers: Part of D11's story, in a sentence.
  - Placement: main text
  - Team (guess): approved by Jie with D11. Scott's review note told her the model is now fitted to
    the answers.

- **D13. Importance fitted to the model's probabilities.**
  - Why it matters to readers: Needed to define importance; the alternatives are technical.
  - Placement: main text (the definition); the alternatives held — appendix or supplementary
    material
  - Team (guess): ours alone. Not in the review note to Jie; a story to show both versions of
    importance is still open.

- **D15. 14 neurons, at 0.90 explained variance.**
  - Why it matters to readers: 14 is set by the visual design, and 0.90 by imitation of the real
    fits; both bear on authenticity.
  - Placement: main text
  - Team (guess): split. 14 neurons comes from the team's designs; 0.90 explained variance is ours
    alone.

- **D3. Words carry weights, not meanings.**
  - Why it matters to readers: A clause within D1.
  - Placement: main text
  - Team (guess): ours alone. Visible in the August demo, but never discussed that we can find.

- **D2. The alien encounter and its question.**
  - Why it matters to readers: Sets the scene; the reason for aliens specifically is undocumented
    (Q12).
  - Placement: main text
  - Team (guess): partly requested. The alien idea came from the same story (Leslie, Jie). The
    encounter and its approach-or-wait question are ours. Scott demoed them in August, and Leslie
    shared the recording with Jie; no response is recorded.

- **D9. Three pathways, not four.**
  - Why it matters to readers: Shows the dataset was pared to the fewest pathways that keep the
    activity working.
  - Placement: main text (one clause); the full reasoning held — section 8 (discussion)
  - Team (guess): consistent with the team's designs: the activity prototype hard-coded 3 pathways ×
    14 neurons. Whether the designs followed our three-pathway dataset or the other way round is
    unknown.

- **D25. A seed search, with a recovery bar.**
  - Why it matters to readers: Transparency about how the trained model was chosen.
  - Placement: held — appendix or supplementary material
  - Team (guess): ours alone (trained-model story, not yet reviewed).

- **D14. One set of conversations, no test set.**
  - Why it matters to readers: A framing choice for ML-literate readers.
  - Placement: held — appendix or supplementary material
  - Team (guess): approved by Jie as part of the rebuild story: it is that story's first acceptance
    criterion. Scott wrote the criteria.

- **D10. The 55 / 35 / 10 variance split.**
  - Why it matters to readers: Tuning detail.
  - Placement: held — appendix or supplementary material
  - Team (guess): ours alone. Not visible to the team.

- **D4. Pathway scores as sums of word weights.**
  - Why it matters to readers: Explains why word contributions are exact in the constructed data;
    matters more for section 5's word view.
  - Placement: held — section 5 or an appendix
  - Team (guess): ours alone. Not visible to the team.

- **D6. Template field notes.**
  - Why it matters to readers: The notes' requirements matter to the activity; the template
    mechanism doesn't.
  - Placement: held — section 6 (curriculum integration) or an appendix
  - Team (guess): partly requested. The story asked that each review "have attributes about it (in
    english)." Notes built from templates are ours; shown in the August demo, no response recorded.

- **D20. Dropout.**
  - Why it matters to readers: Technical.
  - Placement: held — appendix or supplementary material
  - Team (guess): ours alone (trained-model story, not yet reviewed).

- **D19. Word shares and averaged scores.**
  - Why it matters to readers: Technical.
  - Placement: held — appendix or supplementary material
  - Team (guess): ours alone (trained-model story, not yet reviewed).

- **D21. No factor rotation.**
  - Why it matters to readers: Technical.
  - Placement: held — appendix or supplementary material
  - Team (guess): ours alone (trained-model story, not yet reviewed).

- **D24. Permutation SHAP.**
  - Why it matters to readers: Technical; matters more for section 5.
  - Placement: held — section 5 or an appendix
  - Team (guess): ours alone (trained-model story, not yet reviewed).

- **D5. Distinct word magnitudes.**
  - Why it matters to readers: Technical.
  - Placement: held — appendix or supplementary material
  - Team (guess): ours alone. Not visible to the team.