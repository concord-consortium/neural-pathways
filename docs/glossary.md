# Glossary

The names this repo has settled on, for code, comments, docs and tests. Each entry says what the
word means here and, where one was in use, the word it replaces. When a review finds two names for
one thing, or one name for two things, settle it and add it here.

## State

- **store:** write a value into the state tree, through a model action, as when the filter bar
  stores a finished query or the step player stores a marker. Undo, once built, will record it.
  Not "commit" or "set" in prose, though `onCommit` stays the filter bar's event name.
- **save:** keep the state tree as the student's data, so it can be loaded again: the Activity
  Player's save and load. A value stored in the tree is saved with it. Not "store" for this.
- **saved form:** the JSON a model saves as, which the rules in `view-state.md` protect. Not
  "saved shape".
- **draft:** the query being typed, not yet stored. It is volatile: never saved, and not for undo
  to record.

## Messages

- **message:** one item of the dataset. Not "case". The generator, the data and the lab tools call
  it a conversation.
- **place:** a message's index among all of them, in index order. Passes are kept by place.
- **position:** a message's index in the list being stepped through, which the filter decides
  (`listPosition` in Looking Inside a Neural Network, `position` on the message card).
- **pathway reading:** the message shown for one pathway, its words colored by their scores for
  that pathway. Not to be confused with a reading in Extract the Neural Pathways, which is a value.
- **word score:** how much a word pushes a pathway up or down, from the SHAP data. The legend calls
  it Word Contribution, which is the name students see.
- **scale maximum:** the largest |word score| in a fit's SHAP buckets (`word_score_max`), the
  legend's ends.
- **current word:** the word last focused or clicked in a reading, the same word, by its index, in all
  three readings, which holds each reading's Tab stop. Not "selected" in prose, though it is
  `aria-selected` in the markup.
- **tail:** the small triangle under a word's tooltip, over the word. Not "pointer", which is the
  mouse pointer.

## The step system

- **step:** a button in the step row: Looking Inside a Neural Network's Step 1 to Step 4, Extract
  the Neural Pathways' Setup, Collect a Message, Collect All Messages and Extract Pathways. Not a
  point or a stretch of the timeline. Comments, tests and docs call Collect All Messages "Collect
  All"; its full name is for the button's label.
- **marker:** a point on a view's timeline where the scene rests and progress is stored. 0 is the
  start.
- **segment:** the stretch of timeline between two markers, `{ from, to }`, which a step plays.
  Not "keyframe".
- **run:** one play of a segment, started by a press. A run still playing is never stored.
- **frame:** a run at one moment: `currentFrame`, replaced on every animation frame.
- **timeline time:** the milliseconds a timeline is written in, as in `Frame.t` and `duration`:
  real milliseconds at normal speed, the prototype's Medium. The step player stretches them at Slow
  and squeezes them at Fast. Not "virtual time".
- **normal speed:** `NORMAL_SPEED`, key 0, the slider's middle stop, which a screen reader calls
  Medium. Slow and Fast are relative to it.
- **current:** the step marked with `aria-current="step"`: the one whose run plays, or, while
  nothing plays, the one its view marks. Not "pressed", since a step isn't a toggle.
- **unavailable:** a button marked `aria-disabled="true"`, which stays in the tab order and does
  nothing when pressed. Not "disabled", which means the `disabled` attribute.

## The network diagram

- **column:** a drawn layer of the network, as in `columnSizes` and `nodeFill[column]`. Say "layer"
  in prose, since Extract the Neural Pathways also has the lifted column and the deck's columns.
- **unit:** a neuron as an index in a layer or column, as in `nodeFill[column][unit]`.
- **node:** a unit's drawn circle, with its gauge.
- **edge:** a drawn connection between two nodes, colored and weighted by its signal.
- **wire:** the gray line under an edge, drawn whether or not the edge is.
- **phase:** one of the four parts of a message's forward pass: the input fill, then a fan of
  edges into each later column. Looking Inside a Neural Network's Steps 2–4 play phases 2–4; its
  Step 1 is the word flights in place of the input fill.
- **reached:** a neuron whose step has ended: column *c* once the marker is at least *c* + 1. Only
  reached neurons answer hover, click and the keyboard.
- **pin:** make a reached neuron's readout show, by clicking it or pressing Enter or Space on it; the
  pinned neuron is the one shown. Not "select".
- **readout:** the text about the pinned neuron.
- **prompt:** what the readout box says when nothing is pinned and no step plays: what to do next.
- **readout box:** the box under the network that shows the prompt or the readout (`ReadoutBox`).
- **chip:** a word in flight to an input neuron at Step 1: each round sends one per word. Not
  "copy", which is Extract the Neural Pathways', or "fly" or "flier".
- **round:** one input neuron's turn at Step 1, when a chip flies to it from each of the message's
  words. The rounds run back to back, each shorter than the last. Not "pass", which is the forward
  pass.
- **spotlight:** `hiddenLayerSpotlight`, how strongly the hidden layers' nodes are picked out;
  everything else fades to 1 − its strength. Not "dim" for the field. "Dim" and "undim" name the
  spotlight rising and falling, as in the prototype's `dimRest` and `undim`.

## Extract the Neural Pathways

- **canvas:** Extract the Neural Pathways' drawing area, the SVG that `ExtractDrawing` lays out, as
  in `minCanvasWidth` and "half off the canvas". Not the particle canvas.
- **lifted column:** the copies of the 14 hidden neurons that Setup lifts out of the network.
- **deck:** the columns of collected messages' hidden activations, one column each.
- **room:** the stretch of canvas the deck is centered in, from the canvas's left edge to the lifted
  column's left edge (`deckMid`).
- **set:** 20 columns of the deck that move as one; the last set holds fewer when the messages
  don't fill it. Collect All fills the first one a column at a time and adds the rest behind it,
  up to 40. Sets are numbered from 0, so set 0 is the one in front.
- **face:** one of the deck's visible surfaces: the right face is set 0's columns, and the front
  face is each set's last column, where the set in front leaves it showing. Set 0's last column,
  the corner, is on both. Every other column is inside. The top is each column's topmost drawn
  gauge, which only the particles leave from.
- **copy:** one flown circle in the lifted column or the deck.
- **bar copy:** a flown copy of a loading bar, on its way to its pathway box. Not "copy" alone.
- **collection:** one message collected by hand, by Collect a Message or at the start of
  Collect All, from the network running it to its column landing in the deck.
  `collected` counts them, and holds the deck's size once the deck is done; a scene's
  `collections` are the ones in flight or landed.
- **stage:** a part of the extraction whose completion is stored: Setup (`setupDone`), the
  collections (`collected`), the deck (`deckDone`) and the pathways (`pathwaysDone`). A stage still
  playing isn't stored.
- **loading bar:** one loading, drawn beside the lifted column: three to a neuron, one per
  pathway, from zero toward its sign, in proportion to its loading's size, in its sign's color.
- **loading legend:** `LoadingLegend`, the head's legend for the loading bars' direction and color,
  beside the activation legend. The story and the prototype call it the loading key; code and docs
  say loading legend.
- **particle:** one dot carrying a reading from the deck's faces to a loading bar while Extract
  Pathways builds the bars.
- **particle canvas:** the `<canvas>` over the SVG that the particles are painted on while they fly.
- **pick:** the one lifted neuron or pathway whose loadings are shown alone, or none.
  `PathwaysPick`.
- **pathway box:** the square a pathway is drawn as, built from the bar copies of its 14 loading bars.
- **line:** a loading's connector, from its bar's zero to its pathway box.
- **tip:** the three-line instruction over the pathway boxes.

## The alien answers

- **right answer:** whether approaching a group was a good idea, which the model is fitted to
  (`target`, labeled "Actual answer" in the explorer). Not "truth" or "ground truth", though the
  pathway it rests on is the **truth pathway** (`truthPathway`).
- **the model:** in the constructed datasets, the logistic fit of the right answers on the pathway
  scores (`outcomes.model`), whose answers are `classification`. It is fitted, not trained, like
  the fitted network: it is fitted to all 800 conversations, with nothing held out. Text students
  read calls those conversations the training data. The trained dataset's model is the **trained
  model** below.

- **unrecorded factor:** a cause of the right answer that the observers never recorded, so no note,
  attribute or field carries it and it can't be commissioned. In the alien data it is hunger
  (`unrecordedFactor`, `outcomes.unrecorded`). Not "hidden factor": "hidden" means an attribute
  that isn't shown until it is commissioned (`hidden: true`), and the network's hidden layers.

## The fitted network

- **authored activations:** in the constructed datasets, the 14 per-neuron activations the generator
  builds from pathway scores, loadings and noise (`activations.standardized`, and `activations.raw`
  on the wire). Built so that factor analysis on them gives back the authored pathways.
- **fitted network:** in the constructed datasets, the network the generator fits to approximate the
  authored activations and reproduce `classification` (`fitNetwork`, `metadata.network`,
  `alien3Network`). It is fitted, not trained: it reproduces these 800 messages, with nothing held
  out.
- **fit:** several kinds, so say which where more than one could be meant: a **factor-analysis
  fit**, one entry of `fa_fits`, whose loadings and pathway scores the views show; the fitted
  network; and, in the alien data, the model (see above) and the **importance fit**, which fits
  the model's probabilities from the pathway scores and is stored in the factor-analysis fit's
  entry as `pathway_importance` and `pathway_importance_intercept`.
- **tracking unit:** a hidden unit after the embedding, fitted toward one authored neuron. Hidden
  Layer 1's unit *u* tracks neuron *u*; Hidden Layer 2's unit *u* tracks neuron 8 + *u*.
- **noise ceiling:** about the most a word-fed unit can correlate with its authored neuron: √(1 − its
  noise variance), which is the square root of its communality (see
  [alien-activations.md](alien-activations.md#the-fitted-network)).
- **margin:** how far a message's logit for its classification beats the other's.

## The trained alien dataset

- **trained model:** in the trained alien dataset (`alien3-trained`), an encoder from word shares to
  14 tanh neurons and a classifier, the logistic fit of the right answers on those neurons
  (`TrainedModel`, written out as the 30 → 14 → 2 `metadata.network`). Its activations are those
  neurons, and its classifier is that dataset's `outcomes.model`. It is trained in the sense that it
  learns from the words and the right answers, never from the authored pathways; like the
  constructed model, nothing is held out.
- **word shares:** each vocabulary word's count divided by the number of vocabulary words in the
  message (`wordShares`, a network's `input: "shares"`), which the trained model reads in place of
  counts.

## Layout

- **designed size:** the size the views are designed to be used at, 1024 × 562 px as an Interactive
  (see `accessibility.md`).
- **filter row:** the row of controls above the message card, holding the filter bar.
- **Interactive:** a view embedded on its own in an iframe, as the Activity Player embeds it, via
  `?interactive=<view-id>` (see `src/app/README.md`). The sizes in `accessibility.md` and the
  views' READMEs are an Interactive's, the app's gutters included. Not "frame", which means a run at
  one moment.
- **minimum layout size:** the narrowest and shortest a view can be while keeping its layout as
  designed, before anything stacks, wraps or scrolls in a way the design doesn't show. Its README
  gives it. Not "designed width", since the designer didn't choose it.
- **panel head:** the title row at the top of a panel, inside its border. It can hold controls too,
  such as Animate and the speed. Not "toolbar".
- **scroller:** an element that scrolls what it holds, such as a drawing wider than its panel.
  `useKeyboardScrollable` makes it reachable by keyboard. Not "region" for the area: its role is
  `group` or `region` (see `accessibility.md`), and "region" means the role.
- **step row:** the row of controls above the network in Looking Inside a Neural Network and above
  the drawing in Extract the Neural Pathways, holding the steps, Reset and About. `StepButtonGroup`
  draws the steps and Reset in it. Not "toolbar".

## The Lab Explorer's Network view

- **layer description:** `metadata.layers`, a dataset's list of the layers behind its activations,
  input to output (`docs/data/s3-data-format.md`).
- **recorded layer:** a layer whose neurons' values the dataset holds as activations: it has an
  `activation_offset`. In alien3 the recorded values are the authored neurons, which the network's
  hidden layers are fitted to track, so there the offset names the values a layer approximates, not
  its own outputs. The view marks it and draws the others hollow. Not the **unrecorded
  factor**, a cause the observers never note.
- **connection block:** the gray shape joining two neighboring columns when their weights aren't
  drawn one by one: the dataset publishes none, they don't fit the layer description, or a column is
  a grid. Not "band", which is an edge's width tier (`magnitudeBand`), and not "wire", the production
  diagram's gray line under an edge.
