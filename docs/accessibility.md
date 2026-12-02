# Accessibility

Rules the student-facing code (`src/app`, `src/views`, `src/core`) follows, with the WCAG 2.2
success criteria behind each. The lessons are used in classrooms, so they have to work for students
who zoom the page, use a keyboard or use a screen reader.

## Don't scale text to fit its container

Text must be drawn at a size that doesn't depend on how wide its container or the window is. Lay
out wider or narrower, wrap, or scroll instead.

**Why.** A student who needs bigger text zooms the browser. Zoom makes each CSS pixel bigger, which
also makes the window and every container fewer CSS pixels wide. Anything scaled to fit its
container is scaled down by the same factor, so its text comes out the same size at 200% zoom as at
100%. The student has no way left to enlarge it.

That fails [1.4.4 Resize Text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html)
(AA): text must be resizable to 200% without assistive technology. Sizing text in viewport units
fails it the same way, and WCAG lists that as a failure,
[F94](https://www.w3.org/WAI/WCAG22/Techniques/failures/F94).

**What counts as scaling to fit.**
- An SVG with a `viewBox` drawn at `width: 100%` (or any size taken from its container) when it
  holds `<text>`.
- A CSS `transform: scale()`, or a `zoom`, whose factor comes from the container's size.
- Font sizes in `vw`, `vh`, `vmin` or `vmax`, or a `clamp()` built on them.
- Text drawn into a `<canvas>` sized to fit. Text in a canvas is also an image of text, which
  [1.4.5 Images of Text](https://www.w3.org/WAI/WCAG22/Understanding/images-of-text.html) (AA)
  asks you to avoid.

Scaling *up* to fill a wide container counts too. At 200% zoom the container is half as wide, the
factor halves, and the text stays the size it was. A floor or ceiling on the factor only limits
the damage: a canvas scaled down to no less than 0.75 can grow its captions as little as 1.5× at
200% zoom, not 2×.

**What's fine.**
- Graphics with no text, such as the lab's histogram bars (`preserveAspectRatio="none"`).
- A fixed factor that doesn't depend on the container, such as an animation's bounce.
- An SVG drawn at full size, one drawing unit to a CSS pixel (`width` and `height` equal to its
  `viewBox`), even if its layout widens to fill the container. The network diagram works this way.

**When the container is too narrow.** Below the narrowest width a drawing can be laid out at, let
it scroll sideways in its own scroller rather than scale it down. See
[Fit the designed size, and work down to 320 px](#fit-the-designed-size-and-work-down-to-320-px).

**Check it.** Zoom to 200% in a frame as narrow as the lesson will be embedded in, and compare a
label's rendered size with its size at 100%: it should be twice as big. A Playwright context can
stand in for 200% zoom: a viewport half as wide and half as tall, with `deviceScaleFactor: 2`.
Zoom shrinks both dimensions in CSS pixels, so halving only the width would let text sized in `vh`
pass when it shouldn't. Compare in device pixels, a CSS size times the `deviceScaleFactor`,
against a context at the full size with `deviceScaleFactor: 1`.

## Fit the designed size, and work down to 320 px

**The designed size is 1024 × 562 px**, the size the views are designed to be used at. Sizes here
are an Interactive's: the whole iframe a view is embedded in, the app's 16 px gutters included.
- **562 px tall.** Students mostly use Chromebooks, whose screens are the shortest of the devices
  they use, and the lessons are embedded in the Activity Player. 562 px is the height an Interactive
  gets there on a 1366 × 768 Chromebook, below the browser's tabs and address bar, the ChromeOS
  shelf and the Activity Player's header. The prototype lays every view out at this height
  (`AP_CONTENT_H` in its device preview).
- **1024 px wide.** This is a view's width in the standalone app on a landscape iPad (9th
  generation and older), and the widest the prototype's standalone layout gets (`standaloneMax`).
  It counts on the view nav collapsing to a button that floats over the view, which is planned but
  not designed or built; today the nav leaves the view 783 px. It also fits the most common use, the
  Activity Player's 1044 px full-width section.

### In the Activity Player

Our app doesn't use the interactive API, so it never tells the Activity Player a size or an aspect
ratio; reporting its own height that way isn't built. The Activity Player sizes the iframe from the
settings the author picks in LARA, as [`docs/activity-player-sizing.md`](activity-player-sizing.md)
describes. For our views:
- Every column of a two-column layout on a fixed page is narrower than Looking Inside a Neural
  Network's and Extract the Neural Pathways' minimum layout widths, and so is a full-width section on
  an "iPad Friendly (960px)" page, at 904 px. Neural Pathway View of Model Reasoning's is 479 px
  while its flow isn't built, so for now it fits in a layout's 60 or 70 percent column. A responsive
  section's primary column grows with the window.
- The space below the iframe is always empty: our app saves nothing, so there is no "Clear & start
  over" and no teacher feedback.

**The settings that fit the designed size.** Set the library interactive to "Manually set the
native width & height" at 1044 × 562, and put it in a "full-width (single column)" section on a
"Standard (1100px)" page with no responsive section. The iframe is then 1044 × 562 on every window:
the designed height, and room for the designed width. A responsive section anywhere on the page
makes the whole page as wide as the window, so this section's iframe would follow the window too.
Each embed inherits the setting, so authors don't set it themselves. The responsive layouts and the
default aspect ratio don't fit the designed size.

This assumes a Multiple Pages activity, and that **the author gives the interactive a name.** The
Activity Player shows the name in the title bar above the iframe, and in an Interactive the view
leaves out its own title. Without a name there is no title bar, and nothing names the view.

**Check it.** Open `index.html?interactive=<view-id>` in DevTools' device toolbar at the size the
Activity Player would give it (see [`activity-player-sizing.md`](activity-player-sizing.md)).

**Each view has a minimum layout size:** the narrowest and shortest it can be while keeping its
layout as designed, before anything stacks, wraps or scrolls in a way the design doesn't show. It
is set by what the view has to hold, so size it from that, not from one window's measurement. A
comment says what sets it, and the view's README gives it.

1. **A view's minimum layout size fits inside the designed size.** From its minimum layout size up,
   nothing scrolls sideways, nothing is cut off, and the page doesn't scroll down. What doesn't fit
   scrolls inside its own scroller, as the observation notes do, so nothing is left below the fold
   for a student to miss.
2. **Down to 320 CSS px wide,** every view still works. Text and controls wrap or stack, and nothing
   is cut off or unreachable. Drawings and other two-dimensional content scroll sideways in their
   own scroller, which the keyboard can reach. The page may scroll down.

**Why.** [1.4.10 Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) (AA) asks that
content work at 320 CSS px wide, a 1280 px window at 400% zoom, without scrolling in two
directions. It allows content that needs a two-dimensional layout, such as a diagram, to scroll.

**Known gaps.**
- No reviewed design covers widths below 1024 px. Down to its minimum layout width a view keeps the
  prototype's layout, but how it stacks, wraps and scrolls below that is ours, not reviewed. The
  views are built to meet 1.4.10 and 2.1.1 there, and checked in Chromium, but may be too cumbersome
  to be useful to students. At 320 px Extract the Neural Pathways' steps wrap into three rows, with
  About on a fourth, above a canvas that scrolls sideways, and Looking Inside a Neural Network
  stacks into a page about 1,210 px tall in an Interactive
  ([its README](../src/views/looking-inside/README.md) has the heights).
- An Activity Player page that has a responsive section is as wide as the window, with no minimum
  width for the page or its iframes, so an Interactive there is only as wide as the window allows,
  less the Activity Player's padding and margins
  ([`activity-player-sizing.md`](activity-player-sizing.md)). On a 1024 px landscape iPad a
  responsive-full-width iframe is 884 px wide, narrower than Looking Inside a Neural Network's and
  Extract the Neural Pathways' minimum layout widths.
- The recommended fixed page doesn't reflow when a student zooms in. It stays 1100 CSS px wide, so
  the iframe stays 1044 CSS px wide and the views never reach their narrow layouts. In a window
  narrower than the page and its padding, 1180 CSS px, the Activity Player keeps the page centered,
  and its left side can't be scrolled to. At 200% zoom on a 1366 px Chromebook the window is 683 CSS
  px wide, and about 250 px of the page's left side, part of the iframe included, is out of reach.
  The cut-off side is a bug in the Activity Player. A page with a responsive section follows the
  zoom, but then no setting fits the designed size; we recommend the fixed page for the designed
  size, at this cost.
- The minimum layout sizes assume the web fonts. Lato and Barlow Condensed come from Google Fonts,
  and where a network blocks it they fall back to a wider sans-serif. In the fallback font the
  activation legend is wider, and so are the Animate controls, 207 px rather than 184 px, so Looking
  Inside a Neural Network's head wraps up to about 1,115 px, where with the web fonts it is on one
  line from about 981 px. Wrapped, the legend and the controls drop below the title together, and
  the head is 89 px tall rather than 62, at 990 px and at 910 px alike. Its items wrap rather than
  overflow, so nothing runs past the panel at 910 px or at 480 px, and the panels' smallest grows
  with the head, so the page scrolls down sooner. Extract the Neural Pathways' head, which holds
  both legends, is on one line in the fallback font only from about 993 px (its README gives the
  width with the web fonts). Below that it is 90 px tall rather than 62, and below about 975 px About drops below
  the steps, so at the view's 915 px minimum a 562 px Interactive scrolls down 78 px. It fits the
  designed 1024 × 562 either way. Nothing in the head runs past the panel at 480 px or at 915 px.
  These were measured in Chromium on a Mac. Only the messages' font, Spline Sans Mono, is served
  with the app so far. Serving the other two the same way would close this gap.

**Scrollers.** A scroller must work from the keyboard
([2.1.1 Keyboard](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html), A). It may scroll
sideways, down or both: the observation notes only scroll down. Chromium and Firefox make a
scroller with nothing focusable in it reachable by Tab; Safari doesn't.
- Use `useKeyboardScrollable` (`src/core/use-keyboard-scrollable.ts`). Its comment says when it
  makes the element a Tab stop, and what it isn't for.
- Give a `useKeyboardScrollable` scroller its role and name all the time, so they don't come and go
  with the window's size. It is a `group` when an enclosing landmark or dialog already has its name,
  as Extract the Neural Pathways' drawing and Looking Inside a Neural Network's network diagram are,
  inside panels named by the same heading, and About's text is, inside its dialog. Otherwise it is a
  `region` named by its heading, or by the button in its heading, as the observation notes are. A
  `region` inside a landmark with the same name would list the landmark twice.
- A scroller whose content is all in listboxes, apart from their labels, doesn't use
  `useKeyboardScrollable`, and has no role or name, since Tab and the arrow keys reach every option
  and a focused option scrolls into view. Neural Pathway View of Model Reasoning's readings' scroller
  is one once their scores have loaded. While the scores load, it holds plain words, and when it
  overflows Chromium and Firefox may make it a Tab stop with no name. That is accepted, since it lasts
  only for the fetch.
- A drawing that holds controls is not an `img`, which hides everything inside it from assistive
  technology. The network diagram's SVG is a `group` labeled "Network diagram", holding a button for
  each reached neuron. Its own text, which the buttons' names make redundant, is `aria-hidden`.
- A scroller clips what is drawn outside it, so keep the drawing inside its own box, down to a
  fraction of a pixel. The network diagram leaves room for its winning pill to grow as it pops.

## Keep unavailable buttons in the tab order

A button that can't act right now, such as Previous on the first message or Reset with
nothing to reset, is *unavailable*: mark it `aria-disabled="true"`, not with the `disabled`
attribute.

**Why.** A `disabled` button leaves the tab order, and if it has the focus when it becomes
disabled, the browser drops the focus to the page body. A keyboard user stepping with Next would
lose their place at the last message, which works against
[2.4.3 Focus Order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) (A). An
`aria-disabled` button keeps the focus, and a screen reader still finds it and says it is
unavailable ("dimmed"), so the controls read the same at the ends as in the middle.

**What it takes.** `aria-disabled` only changes what assistive technology hears; the button still
gets clicks, Enter and Space.
- Ignore the press while it is unavailable, as the card's `NavButton` does with `onClick`.
- Style it with the `unavailable` mixin in `src/core/button.scss`. Only its face fades, so its
  focus ring stays clear, and in forced-colors mode it is painted `GrayText`, as a native disabled
  button is. WCAG's contrast minimums don't apply to inactive controls, so the fade is allowed.
