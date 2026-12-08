# Paper section 4: the alien dataset and computational model — design

Story: [NPW-81](https://concord-consortium.atlassian.net/browse/NPW-81). The paper is the NNMaker
paper ([Google Doc](https://docs.google.com/document/d/17cnoVvZfG8deeJcvEYZetLL-UbtEJrLxfVDGC1ARZ5Q/edit?tab=t.0));
its Prompt tab, Step 2 (2.1–2.5), gives the section's structure and writing rules.

## Intent

The paper's section 4, "Pedagogical dataset and computational model design," needs a draft written
from the project's technical work: the alien language dataset, the model, its training, and how
pathways are identified. Readers are K–12 AI education researchers, learning scientists and
designers. The paper's contribution is design knowledge, so what will interest them most is why
the project made the trade-offs it did, not only what the dataset and model are. The draft
describes the dataset and model as required, and puts the decisions and their trade-offs at the
center.

Section 5 (visualization design) is also in this story, but comes after this one, with its own
design.

## Goals

- A draft of section 4 that follows Step 2 of the Prompt tab and its writing rules.
- Every important technical claim names its source in the repo.
- The decisions behind the dataset and model, with the alternatives considered and what each
  traded off, drawn from the design specs where the docs don't record them.
- Gaps marked with the prompt's markers: [TECHNICAL CLARIFICATION NEEDED], [DESIGN RATIONALE
  NEEDED], [CITATION NEEDED].
- A list of questions for the authors that the draft raises, split into questions for the
  technology developer and for the learning scientist, as the prompt's deliverable E does.
- Recommended figures and tables for the section.
- The dataset and model rows of the design rationale matrix (the prompt's deliverable D). The
  matrix spans sections 4 and 5, but the dataset's rows stand on their own, and working them out
  while focused on the dataset is useful. Section 5 adds its rows later.

## Non-goals

- Section 5. It follows, in its own design.
- The four-pathway dataset. The activity uses the three-pathway one.
- Writing into the Google Doc. The draft moves there later, once Scott approves it.

## Anti-goals

- **Nothing invented.** No dataset property, parameter, rationale, finding or citation that the
  sources don't support. A missing piece gets a marker, not a plausible guess.
- **No overstating the pathways.** The draft must not imply that a pathway is a discrete concept
  or a causal mechanism, or that the pathways fully explain the model.
- **No hiding that the dataset is constructed.** A reader must come away knowing which parts were
  authored and which were learned.
- **No claims of learning outcomes.** Untested intentions are worded as "was designed to" or "is
  intended to."

## Approaches

**Which model the section presents** (chosen: A).

- **A. The constructed dataset, described openly, with the trained model as a check.** The
  constructed `alien3` dataset is what students use. The section says plainly that its pathways
  were authored, its activations built from them, and the network students see fitted to
  approximate them. The trained `alien3-trained` model then shows that a model really trained on
  the same conversations recovers the same pathways (r ≈ 0.97) and the same bias, though its
  pathways explain much less of its neurons' variance (0.26 against 0.90) and disagree with it
  more often (56 conversations against 1).
- B. The trained model as the main model. More authentic, but the paper would describe a model
  students don't see.
- C. The constructed dataset alone. Simplest, but it invites the critique a reviewer already made,
  that no training could have produced the model.

**Where the draft is written** (chosen: markdown in the repo). Markdown on this branch lets each
source be a link and lets Scott review changes as a diff. Writing straight into a Google Doc tab
puts it where the co-authors work, but loses the diff and the links, and edits a shared document
while the draft is rough. The draft moves to a new tab of the paper doc later.

**How claims stay grounded** (chosen: a fact sheet first). Every claim the section needs goes into
the fact sheet with its source before any prose is written, and the prose draws only on the fact
sheet.
Writing straight from the docs is faster, but lets drift between docs and code reach the paper.
The docs have drifted before: the rebuild spec found that a claim in `docs/possible-activity.md`
about the direction of the model's errors was wrong.

## Design

### Files

All in `docs/paper/`:

The working files use lists with labeled fields in each item, not markdown tables, so they are
easy to review and revise line by line. For example:

```markdown
- **F12. The encoder has 14 neurons.**
  - Value: 30 word-share inputs → 14 tanh neurons
  - Kind: documented technical fact
  - Source: docs/alien-trained-model.md, "The model"; generator/alien-trained/config.ts
```

- `section-4-facts.md`: the fact sheet, in two numbered lists.
  - **Facts:** claim, value, kind, source. Kind is one of the prompt's distinctions: documented
    technical fact, documented pedagogical intention, interpretation (ours), or empirical
    evidence. Numbers, definitions and equations are preserved as the sources give them.
  - **Decisions:** decision, alternatives considered, why this one, what it traded off, source.
- `section-4-outline.md`: the section's structure, following 2.1–2.5, with a word budget per
  subsection, and the decisions ranked by how much they matter to the paper's readers. Each
  decision is placed in the main text or in a "held" list.
- `design-rationale-matrix.md`: the dataset and model rows of the matrix, one list item per design
  challenge, with the prompt's fields: design challenge, design decision, technical
  implementation, intended pedagogical purpose, hypothesized learning mechanism, supporting
  evidence or source, limitations. It grows from the fact sheet's decisions, and section 5 adds
  its rows later. When it moves to the paper doc it can become the table the prompt asks for.
- `section-4-draft.md`: the manuscript text, then, clearly separated from it, recommended figures
  and tables (content, purpose, suggested caption, source materials) and the questions for the
  authors.

### Sources and how they're cited

- The docs in `docs/` and `docs/data/` for what is built.
- The design specs in `docs/superpowers/specs/` for decisions and the alternatives considered,
  since the reference docs record what was decided more often than why.
- The generator configs and code (`generator/`) for every number. Where a doc and the code
  disagree, the code wins, and the disagreement becomes a question for the authors.
- The NNMaker docs copied into `docs/data/` for the pathway method's origin in Fiacco's thesis and
  the Yelp pathways' limits, which motivate 2.1.

In the draft, sources appear as bracketed notes after the claim, linking a file and section, for
example `[source: docs/alien-trained-model.md, "Dropout"]`. They are working notes for the
authors and come out before submission.

### Word budget

The outline holds the main text to the paper's 1,500-word ceiling. Decisions are ranked, and
those that don't fit go on a held list, each with a suggested home: the discussion (section 8), an
appendix or supplementary material, or a question to the authors on whether the venue allows more
length. Scott decides which decisions make the main text when he reviews the outline, before any
prose is written.

### Order of work

1. Fact sheet and outline. Scott reviews the outline and picks the main-text decisions.
2. The design rationale matrix's dataset rows, from the fact sheet's decisions. Its pedagogical
   purpose and learning mechanism fields are where the documented intentions run out soonest, so
   it also feeds the questions for the learning scientist.
3. The draft, from the fact sheet, the matrix and the approved outline.
4. Verification: a fresh agent, given only the draft and the repo, checks each number and claim
   against its cited source and reports mismatches. Mismatches are fixed in the draft and, if the
   fact sheet was wrong, there too.
5. Scott reviews the draft. Later, it moves to a new tab of the paper doc.

## Left to the builder

- The fact sheet's exact rows, and how claims are grouped within it.
- The prose itself, within the outline and the writing rules.
- Which figures and tables to recommend.
