# Section 4 outline: pedagogical dataset and computational model design

The structure follows Step 2 of the paper's Prompt tab (2.1–2.5). Ids refer to
[section-4-facts.md](section-4-facts.md): F for facts, D for decisions, Q for questions.

**Naming.** The draft never names the NNMaker repository. It was built as part of this project,
so readers won't know it. The draft calls it the project's earlier pipeline on Yelp reviews. The
same goes for the repository's own names (`alien3`, `alien3-trained`, file paths) outside source
notes.

**Framing (revised after Scott's review, Dec 10).** The section is about the constructed dataset
students use, and says plainly what was authored: the pathways, the activations built from them,
and the network fitted to approximate them. The trained model gets a short note: it shows that
the pathways and the bias can exist in a model that was really trained, not that they are likely
to. Its seed was chosen to show this, and the paper says so. Its explained variance is reported as
measured. The decisions, with what each traded off, are the thread through every subsection.
Decisions only the developers have seen get a `[TEAM REVIEW NEEDED]` marker in the draft, so
partners look at them when they review the paper.

**Budget.** The paper allows 1,000–1,500 words. The budgets below total 1,500.

## 2.1 Why a purpose-built dataset

- Budget: 250
- Points:
  - The method: pathways as factors found by factor analysis on a trained model's neuron
    activations, after Fiacco's thesis; this project first applied it to a DistilBERT classifier
    of Yelp reviews (F1, F2).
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

- Budget: 300
- Points:
  - The setting and the question: 800 recorded alien conversations with observers' field notes;
    "is now a good time to approach them?", which translation can't answer (F8, F9, F56).
  - The vocabulary: 30 words in three groups of ten, each weighted on one pathway (F10).
  - Three authored pathways and their roles: P0 carries the right answer, P1 a pattern the answer
    doesn't depend on, P2 the bias; 55 / 35 / 10 of the variance (F15, F61, F52).
  - Nine observer attributes: three follow pathways at chosen strengths, six are decoys, four are
    hidden until a student "commissions" them, the bias attribute among them (F16, F17, F58, F60).
  - The bias attribute is arguable: resource stress describes the surroundings, and students can
    defend the model for using it; the activity has them judge whether the model may use it (F18,
    F59, D8's outcome).
  - The right answer depends on P0 and hunger, which nobody recorded; resource stress itself has
    no effect, but hungry groups are mostly stressed ones, so the right answers lean against them
    (F20, F21, F22).
- Decisions: D2, D7, D8, D9 (one clause), D11

## 2.3 How the constructed model is built

- Budget: 400
- Core (Scott, Dec 10): how the constructed model is built, concisely and in order, as numbered
  steps with an equation each (Scott's D12 comment: "this process in its entirety should be
  described in the paper in pseudo code or equations"):
  1. Each conversation's words are drawn, tilted by latent factors; its pathway scores are the
     sums of its words' weights, standardized (F13, F14).
  2. Hunger is drawn and the right answer computed from P0 and hunger (F20).
  3. A logistic regression on all 800 conversations' pathway scores against their right answers
     gives one weight per pathway and an intercept (F24).
  4. Those weights give each conversation's prediction: 81% accurate, wrong for 37% of stressed
     groups and 11% of the others, and wrong in both directions (F25, F26, F27).
  5. 14 neurons are built from the pathway scores: scores × loadings plus noise, at 0.90 explained
     variance to match the Yelp fits and the pathway literature (F28, F29, F62).
  6. The network students see, 10 → 8 → 6 → 2, kept from the prototype, is fitted so its hidden
     units track the 14 neurons and its outputs reproduce every prediction (F30, F64). It
     approximates rather than generates the neurons, because its second hidden layer is computed
     from its first and factor analysis needs neurons whose variation is their own (F38).
- Points:
  - Why the model is fitted, not written: the first, hand-written version couldn't have come from
    training, and a reviewer saw it (F23, F47).
- Recommended figure: a pipeline diagram of the six steps.
- Decisions: D12, D15, D16, D27

## 2.4 Identifying pathways, and a trained check

- Budget: 300
- Points:
  - The computational definition, with the projection and reconstruction equations: loadings,
    pathway scores, noise variance, explained variance (F36). The Yelp pipeline adds pathways until
    they explain 90% of the variance (F37).
  - Constructed: factor analysis on the 14 neurons gives back the authored pathways (r ≥ 0.98), with
    a clean elbow at three (F39).
  - Pathway importance: a fit of the model's probabilities on the pathway scores; agrees with the
    constructed model on 799 of 800 conversations (F42).
  - The trained note: a model trained on the same conversations without the pathways (autoencoder
    then classifier) is 82% accurate with the same bias; three factors on its 14 neurons recover the
    authored pathways at r 0.97–0.98 but explain 0.256 of their variance, reported as measured; the
    training seed was chosen from 20 because it recovers all three (F6, F31, F32, F33, F35, F40,
    F41). The activity keeps the constructed dataset (F51).
  - Definition against interpretation: a pathway is a pattern of co-varying neurons; students link
    it to meaning by correlating it with attributes (F43), and a correlation of 0.65 leaves most
    of the pathway unexplained (F45).
- Decisions: D13, D17, D22, D25, D26

## 2.5 Affordances and limitations

- Budget: 250
- Points:
  - What the coordinated design is intended to let students investigate: a bias they can trace
    from the model's errors to a pathway, to the notes, to an attribute, to the training data
    (F46, F63).
  - The central trade-off, authenticity against interpretability: the constructed dataset
    guarantees pathways that mean something and a bias that can be found; the trained model shows
    the real relation is looser (F41, F50).
  - Limitations: the world is authored; hunger leaves no trace in the conversations, so the bias
    comes from information the model never had; students may side with the model until hunger is
    collected (F49, F50). There is no test set: students see only the conversations the model was
    trained on, which keeps the activity simple but leaves out using a model on new data (F9, D14).
  - What is intended is not demonstrated: no learner data yet (Q9). The formative evidence is
    expert review of the dataset itself (F47).
- Decisions: D14

## Decisions ranked

Most interesting to the paper's readers first. "Main text" decisions appear in the draft;
"held" decisions go to the draft's held list with their suggested home. Revised Dec 10 after
Scott's review: the trained model's details are held, since the paper treats it as a note.

Whether partners have seen each decision is in the "Team (guess)" field of each decision in
[section-4-facts.md](section-4-facts.md#decisions).

- **D11. The bias comes from an unrecorded cause, hunger.**
  - Why it matters to readers: It shows how to build a bias that a model could really learn,
    through a stand-in attribute, which is how bias arises in real systems.
  - Placement: main text

- **D12. The constructed model is fitted to the right answers.**
  - Why it matters to readers: The core of how the constructed model is built, given as steps
    with equations.
  - Placement: main text

- **D1. An invented language, not natural-language data.**
  - Why it matters to readers: The core move. It explains why the project departs from authentic
    data, and the cost of doing so.
  - Placement: main text

- **D8. An arguable bias attribute.**
  - Why it matters to readers: A pedagogical choice specific to AI ethics education: bias as a
    normative claim students argue about.
  - Placement: main text

- **D7. Graded correlations, and a hidden bias attribute.**
  - Why it matters to readers: Different tools are needed to find different things, and hidden
    attributes model qualitative coding.
  - Placement: main text

- **D16. The drawn network approximates the activations.**
  - Why it matters to readers: A disclosure the paper owes its readers, and a concrete case of a
    visualization constraint shaping the model.
  - Placement: main text

- **D27. The drawn network has two hidden layers: 10 → 8 → 6 → 2.**
  - Why it matters to readers: It is the cause behind D16: a shape kept from the prototype, whose
    second layer depends on the first. Its own reason is still open (Q19).
  - Placement: main text, one clause with D16

- **D17. Train a real model without the pathways, and find them afterward.**
  - Why it matters to readers: It answers the obvious objection to a constructed dataset: the
    pathways and the bias can exist in a model that was really trained.
  - Placement: main text, as a short note

- **D22. Three pathways, with explained variance reported as measured.**
  - Why it matters to readers: The honest number behind the authenticity trade-off.
  - Placement: main text, one clause

- **D25. A seed search, with a recovery bar.**
  - Why it matters to readers: The trained note shows possibility, not likelihood, and readers
    need to know the seed was chosen.
  - Placement: main text, one clause

- **D14. One set of conversations, no test set.**
  - Why it matters to readers: A limitation ML-literate readers will notice; requested by the team
    for simplicity.
  - Placement: main text, in the limitations

- **D15. 14 neurons, at 0.90 explained variance.**
  - Why it matters to readers: 14 is set by the visual design, and 0.90 by imitation of the real
    fits; both bear on authenticity.
  - Placement: main text, one clause

- **D26. The activity keeps the constructed dataset.**
  - Why it matters to readers: Readers need to know which model students actually see.
  - Placement: main text, one clause

- **D13. Importance fitted to the model's probabilities.**
  - Why it matters to readers: Needed to define importance; the alternatives are technical.
  - Placement: main text (the definition); the alternatives held — appendix or supplementary
    material

- **D3. Words carry weights, not meanings.**
  - Why it matters to readers: A clause within D1.
  - Placement: main text

- **D2. The alien encounter and its question.**
  - Why it matters to readers: Sets the scene.
  - Placement: main text

- **D9. Three pathways, not four.**
  - Why it matters to readers: Shows the dataset was pared to the fewest pathways that keep the
    activity working.
  - Placement: main text (one clause); the full reasoning held — section 8 (discussion)

- **D18. An autoencoder, not an end-to-end classifier.**
  - Why it matters to readers: The obvious design overfitted. A trained-model detail now that the
    trained model is a note.
  - Placement: held — appendix or supplementary material

- **D23. Importance may disagree with the model.**
  - Why it matters to readers: Matters for the trained model (93% agreement), not the constructed
    one (799 of 800).
  - Placement: held — section 8 (discussion) or an appendix

- **D10. The 55 / 35 / 10 variance split.**
  - Why it matters to readers: Tuning detail.
  - Placement: held — appendix or supplementary material

- **D4. Pathway scores as sums of word weights.**
  - Why it matters to readers: The sum appears in the core steps; its reason, exact word
    contributions, matters for section 5's word view.
  - Placement: held — section 5 or an appendix

- **D6. Template field notes.**
  - Why it matters to readers: The notes' requirements matter to the activity; the template
    mechanism doesn't.
  - Placement: held — section 6 (curriculum integration) or an appendix

- **D24. Permutation SHAP.**
  - Why it matters to readers: Advanced readers may ask how word contributions work for the
    trained model.
  - Placement: held — section 5 or an appendix

- **D20. Dropout.**
  - Why it matters to readers: Technical.
  - Placement: held — appendix or supplementary material

- **D19. Word shares and averaged scores.**
  - Why it matters to readers: Technical.
  - Placement: held — appendix or supplementary material

- **D21. No factor rotation.**
  - Why it matters to readers: Technical.
  - Placement: held — appendix or supplementary material

- **D5. Distinct word magnitudes.**
  - Why it matters to readers: Technical.
  - Placement: held — appendix or supplementary material
