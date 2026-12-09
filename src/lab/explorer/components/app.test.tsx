import React from "react";
import { act, render, screen, fireEvent } from "@testing-library/react";
import { App } from "./app";
import { fetchIndex, fetchShap } from "../../../core/data-loader";
import { S3Index, S3FaFit, S3Item } from "../../../core/types/s3-data";
import { AttributeDefinition } from "../../../core/types/attributes";
import { DatasetDefinition } from "../../../core/datasets/dataset-definition";

// The App under test always talks to the network through data-loader; mocking
// it here is what lets these tests control exactly when each dataset's index
// "arrives," which is the whole point of the race-condition and stale-hash
// tests below.
jest.mock("../../../core/data-loader", () => ({
  fetchIndex: jest.fn(),
  fetchShap: jest.fn(),
}));

const mockedFetchIndex = fetchIndex as jest.MockedFunction<typeof fetchIndex>;
const mockedFetchShap = fetchShap as jest.MockedFunction<typeof fetchShap>;

function makeFit(): S3FaFit {
  return {
    source_split: "test",
    n_pathways: 0,
    explained_variance_per_pathway: [],
    pathway_importance: [],
    pathway_score_min: [],
    pathway_score_max: [],
  };
}

function makeItem(id: string, text: string): S3Item {
  return {
    id,
    sources: { test: [0] },
    text,
    target: 1,
    target_label: "positive",
    pathway_scores: {},
    pathway_variance_fractions: {},
  };
}

function makeIndex(
  fitName: string, item: S3Item, attributes?: AttributeDefinition[],
): S3Index {
  return {
    metadata: { fa_fits: { [fitName]: makeFit() }, review_sets: {}, ...(attributes && { attributes }) },
    items: [item],
  };
}

const yelpItem = makeItem("yelp-item-1", "This is a yelp review about pizza.");
// attributes carries real coded values so AttributeChips (fed by
// dataset.getAttributeValue) actually renders a chip for each one — without
// this, chips-visibility assertions below would trivially pass by rendering
// nothing at all.
const alienItem: S3Item = {
  ...makeItem("alien-item-1", "This is an alien conversation about tarrak."),
  attributes: { voices_raised: 1, resource_stressed: 0, young_present: 1 },
};

// Two hidden entries, because Task 3's sorted-order test needs a case where
// insertion order and sorted order differ.
const alienAttributes: AttributeDefinition[] = [
  { key: "voices_raised", label: "Voices raised", description: "Volume rose.", type: "binary" },
  {
    key: "resource_stressed", label: "Resource stressed",
    description: "Whether the surroundings showed scarcity.", type: "binary", hidden: true,
  },
  {
    key: "young_present", label: "Young present",
    description: "Whether any juvenile was present.", type: "binary", hidden: true,
  },
];

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (err: Error) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (err: Error) => void;
  // No defensive .catch() here: mockedFetchIndex hands this promise straight
  // to the App's fetch-index effect, which attaches its own .then().catch()
  // synchronously during the same render that calls fetchIndex — so the
  // promise never has a tick without a rejection handler attached.
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

describe("App dataset switching", () => {
  let pending: Record<string, Deferred<S3Index>[]>;

  beforeEach(() => {
    pending = {};
    mockedFetchIndex.mockReset();
    mockedFetchShap.mockReset();
    mockedFetchIndex.mockImplementation((config: DatasetDefinition) => {
      const entry = deferred<S3Index>();
      (pending[config.id] ??= []).push(entry);
      return entry.promise;
    });
    // Not exercised by these tests: no fixture item declares has_shap.
    mockedFetchShap.mockRejectedValue(new Error("fetchShap should not be called in these tests"));
    window.location.hash = "";
  });

  afterEach(() => {
    window.location.hash = "";
  });

  async function resolveNext(id: string, index: S3Index) {
    const next = pending[id]?.shift();
    if (!next) throw new Error(`No pending fetchIndex call for "${id}"`);
    await act(async () => {
      next.resolve(index);
      // Flush the microtask queue so the effect's .then body runs and its
      // resulting state updates commit before the next assertion.
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  async function rejectNext(id: string, message: string) {
    const next = pending[id]?.shift();
    if (!next) throw new Error(`No pending fetchIndex call for "${id}"`);
    await act(async () => {
      next.reject(new Error(message));
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  it("applies a dataset and item named by a hashchange", async () => {
    render(<App />);
    await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));

    await act(async () => {
      window.location.hash = `#dataset=alien&item=${alienItem.id}`;
      window.dispatchEvent(new Event("hashchange"));
    });
    await resolveNext("alien", makeIndex("alien-fa-4", alienItem));

    expect(screen.getByRole("combobox")).toHaveValue("alien");
    // The restored item is selected rather than showing the empty state: its
    // text now appears twice — once in the results-list snippet, and again in
    // the item panel that only renders once something is selected. The empty
    // state's noun is dataset-driven, so match on the sentence shape rather
    // than a hard-coded "review" — otherwise this assertion would trivially
    // pass for the alien dataset (whose empty state says "conversation")
    // regardless of whether an item was actually selected.
    expect(screen.queryByText(/Select a \S+ from the results/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(alienItem.text)).toHaveLength(2);
  });

  it("does not resurrect the previous dataset's search query on a dropdown switch", async () => {
    render(<App />);
    await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "stars:5" } });
    expect(screen.getByRole("textbox")).toHaveValue("stars:5");

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "alien" } });
    await resolveNext("alien", makeIndex("alien-fa-4", alienItem));

    expect(screen.getByRole("combobox")).toHaveValue("alien");
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  // No test here for the index-fetch effect's stale-response guard (the
  // `let cancelled = false` / `return () => { cancelled = true; }` pair in
  // the fetch-index effect in app.tsx) — see the fix report for why a
  // non-contrived one could not be built in this codebase, and what was tried.

  it("keeps the dataset dropdown available after a load error, so switching datasets recovers", async () => {
    render(<App />);
    await rejectNext("yelp", "index fetch failed");
    expect(screen.getByText(/Error loading data: index fetch failed/i)).toBeInTheDocument();

    // The dropdown must still be reachable: it is the user's only recovery
    // path out of the error state (see finding 1 of the final-fixes review).
    expect(screen.getByRole("combobox")).toHaveValue("yelp");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "alien" } });
    await resolveNext("alien", makeIndex("alien-fa-4", alienItem));

    expect(screen.queryByText(/Error loading data/i)).not.toBeInTheDocument();
    expect(screen.getByRole("combobox")).toHaveValue("alien");
    expect(screen.getAllByText(alienItem.text)).toHaveLength(1);
  });

  it("routes a generated index whose attributes collide with a derived attribute to the error state", async () => {
    render(<App />);
    await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));

    const badIndex = makeIndex("alien-fa-4", alienItem);
    badIndex.metadata.attributes = [
      {
        key: "target", label: "Duplicate of a derived attribute", description: "collides on purpose",
        type: "binary", valueLabels: { 0: "no", 1: "yes" },
      },
    ];
    await act(async () => {
      window.location.hash = "#dataset=alien";
      window.dispatchEvent(new Event("hashchange"));
    });
    await resolveNext("alien", badIndex);

    expect(screen.getByText(/Error loading data/i)).toBeInTheDocument();
    expect(screen.getByText(/Duplicate attribute key "target"/i)).toBeInTheDocument();
  });

  it("renders no trace of an uncommissioned attribute anywhere in the app", async () => {
    // Covers the chips and the search help dialog together, and will also catch
    // a future surface that renders attributes without anyone remembering this
    // constraint exists.
    //
    // Both surfaces have to actually be on screen for that coverage to be real.
    // The search help dialog starts closed, so it is opened below. The chips
    // surface (AttributeChips, mounted inside ItemPanel) only renders once an
    // item is selected — app.tsx renders ItemPanel via `selectedItem ? … :` —
    // so the item is named in the initial hash here rather than left unselected.
    window.location.hash = `#dataset=alien&item=${alienItem.id}`;
    render(<App />);
    await resolveNext("alien", makeIndex("alien-fa-4", alienItem, alienAttributes));

    fireEvent.click(screen.getByLabelText("Search help"));

    // Positive control that the chips surface specifically is mounted and
    // rendering, not just present in the tree by coincidence: this test id is
    // emitted only by AttributeChips, one span per attribute it draws a chip
    // for.
    expect(screen.getByTestId("attribute-chip-voices_raised")).toBeInTheDocument();
    expect(screen.queryByTestId("attribute-chip-resource_stressed")).not.toBeInTheDocument();

    expect(document.body.textContent).not.toContain("resource_stressed");
    expect(document.body.textContent).not.toContain("Resource stressed");
    expect(document.body.textContent).not.toContain("showed scarcity");
    // The visible one is still there, so this is not passing by rendering nothing.
    expect(document.body.textContent).toContain("Voices raised");
  });

  describe("commissioning", () => {
    async function renderAlien(hash = "#dataset=alien") {
      window.location.hash = hash;
      render(<App />);
      await resolveNext("alien", makeIndex("alien-fa-4", alienItem, alienAttributes));
    }

    it("commissions an attribute and writes it to the hash", async () => {
      await renderAlien();
      fireEvent.click(screen.getByRole("button", { name: /codings/i }));
      fireEvent.click(screen.getByTestId("commission-resource_stressed"));
      // Close the Codings dialog before checking visibility elsewhere: its own
      // "Commissioned in this session" list would otherwise satisfy the
      // assertion below regardless of whether applyCommissions actually made
      // the attribute visible to the rest of the app. The search help dialog
      // (opened next) renders dataset.attributes — the real surface — the
      // same way the pinning test above proves an uncommissioned attribute is
      // absent from it.
      // "expanded: true" (rather than another name match on /codings/i) is
      // what picks the trigger and not the "Reset codings" button that now
      // also exists inside the open dialog.
      fireEvent.click(screen.getByRole("button", { name: /codings/i, expanded: true }));

      fireEvent.click(screen.getByLabelText("Search help"));
      expect(document.body.textContent).toContain("Resource stressed");
      expect(window.location.hash).toContain("coded=resource_stressed");
    });

    it("applies a commissioned attribute named in the hash on load", async () => {
      await renderAlien("#dataset=alien&coded=resource_stressed");
      // Assert via the search help dialog (dataset.attributes) rather than the
      // Codings dialog: the Codings dialog would show "Resource stressed" in
      // its "Commissioned in this session" list purely because the key was
      // parsed out of the hash into commissioned state, regardless of whether
      // applyCommissions ever made the attribute visible to the explorer. The
      // search help dialog is never opened by the Codings dialog, so this
      // cannot be satisfied by the wrong surface.
      fireEvent.click(screen.getByLabelText("Search help"));
      expect(document.body.textContent).toContain("Resource stressed");
    });

    it("writes commissioned keys in sorted order", async () => {
      // young_present first, so insertion order and sorted order differ and the
      // test would fail if the keys were written in the order they were clicked.
      await renderAlien();
      fireEvent.click(screen.getByRole("button", { name: /codings/i }));
      fireEvent.click(screen.getByTestId("commission-young_present"));
      fireEvent.click(screen.getByTestId("commission-resource_stressed"));
      expect(window.location.hash).toContain("coded=resource_stressed,young_present");
    });

    it("drops coded from the hash on reset", async () => {
      await renderAlien("#dataset=alien&coded=resource_stressed");
      fireEvent.click(screen.getByRole("button", { name: /codings/i }));
      fireEvent.click(screen.getByRole("button", { name: /reset/i }));
      expect(window.location.hash).not.toContain("coded=");
    });

    it("clears commissions when the dataset changes", async () => {
      await renderAlien("#dataset=alien&coded=resource_stressed");
      fireEvent.change(screen.getByLabelText("Dataset:"), { target: { value: "yelp" } });
      await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));
      expect(window.location.hash).not.toContain("coded=");
    });

    it("ignores a coded key that names no attribute of this dataset", async () => {
      // A stale or hand-edited link should show something rather than erroring,
      // and the junk key must not survive into the URL the app writes back.
      await renderAlien("#dataset=alien&coded=not_a_real_key");
      expect(screen.getByText("Pathway Explorer")).toBeInTheDocument();
      expect(window.location.hash).not.toContain("not_a_real_key");
    });

    it("does not let a junk coded key arriving via hashchange survive into the url", async () => {
      // Same guarantee as the load-time version above, but for the hashchange
      // path (Back/Forward, or a link clicked from within the app) rather than
      // the initial mount — the two paths sanitize independently.
      await renderAlien();
      act(() => {
        window.location.hash = "#dataset=alien&coded=not_a_real_key";
        window.dispatchEvent(new Event("hashchange"));
      });
      expect(window.location.hash).not.toContain("not_a_real_key");
    });

    it("clears commissions when a hashchange drops coded", async () => {
      // The brief calls this out by name: Back to a URL without coded= must
      // clear the set, or the URL and the app disagree about what is
      // commissioned. Asserted through the search help dialog (dataset.attributes)
      // for the same reason the commissioning tests above are: the Codings
      // dialog's own list would not distinguish "really cleared" from
      // "state.commissioned is stale but nothing re-rendered."
      await renderAlien("#dataset=alien&coded=resource_stressed");
      act(() => {
        window.location.hash = "#dataset=alien";
        window.dispatchEvent(new Event("hashchange"));
      });
      fireEvent.click(screen.getByLabelText("Search help"));
      expect(document.body.textContent).not.toContain("Resource stressed");
      // Positive control: still-visible attributes are still there, so the
      // assertion above is not passing because the help dialog failed to open.
      expect(document.body.textContent).toContain("Voices raised");
    });

    it("shows no codings button for a dataset that hides nothing", async () => {
      render(<App />);
      await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));
      // Positive control, matching the pattern used above: confirms the app
      // actually rendered, so the absence below is not passing because
      // nothing rendered at all.
      expect(screen.getByText("Pathway Explorer")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /codings/i })).toBeNull();
    });
  });

  it("offers a Fields view in the toggle and switches to it", async () => {
    render(<App />);
    await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));

    fireEvent.click(screen.getByRole("button", { name: "Fields" }));

    expect(screen.getByTestId("fields-view")).toBeDefined();
    expect(window.location.hash).toContain("view=fields");
  });

  it("states the scope using the dataset's item noun", async () => {
    render(<App />);
    await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));

    fireEvent.click(screen.getByRole("button", { name: "Fields" }));

    // textContent, not getByText: resultCount sits inside a <strong>, and
    // getByText only joins an element's direct text-node children.
    expect(screen.getByTestId("fields-scope").textContent).toContain("1 of 1 reviews");
  });

  it("leaves the results panel alone when switching to Fields", async () => {
    render(<App />);
    await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));

    // The panel is the reader's place in the data; a view switch changes what
    // sits beside it, never what it lists.
    const before = screen.getAllByTestId("result-card").length;
    expect(before).toBe(1);

    fireEvent.click(screen.getByRole("button", { name: "Fields" }));

    expect(screen.getByTestId("fields-view")).toBeDefined();
    expect(screen.getAllByTestId("result-card")).toHaveLength(before);
    expect(screen.getByText("This is a yelp review about pizza.")).toBeDefined();
  });

  it("restores the fields view from the hash on load", async () => {
    window.location.hash = "#view=fields";
    render(<App />);
    await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));

    expect(screen.getByTestId("fields-view")).toBeDefined();
  });

  it("applies a fields view named by a hashchange", async () => {
    render(<App />);
    await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));

    await act(async () => {
      window.location.hash = "#view=fields";
      window.dispatchEvent(new Event("hashchange"));
    });

    expect(screen.getByTestId("fields-view")).toBeDefined();
  });

  describe("pathway prediction intercept", () => {
    // One pathway scoring -1 with importance 1: the sum alone says "wait" (-1.00), and only the
    // importance fit's intercept of 2 turns it into "approach" (+1.00). So both assertions fail if
    // the app stops handing the intercept to the pathway panel or to the search's flattened items.
    const fit: S3FaFit = {
      ...makeFit(),
      n_pathways: 1,
      explained_variance_per_pathway: [0.5],
      pathway_importance: [1],
      pathway_importance_intercept: 2,
      pathway_score_min: [-2],
      pathway_score_max: [2],
    };
    const item: S3Item = {
      ...alienItem,
      pathway_scores: { "alien-fa-4": [-1] },
      pathway_variance_fractions: { "alien-fa-4": [1] },
      classification: 1,
    };
    const index: S3Index = {
      metadata: { fa_fits: { "alien-fa-4": fit }, review_sets: {}, attributes: alienAttributes },
      items: [item],
    };

    it("adds the intercept to the selected item's pathway prediction", async () => {
      window.location.hash = `#dataset=alien&item=${item.id}`;
      render(<App />);
      await resolveNext("alien", index);

      expect(screen.getByTestId("pathway-prediction-value").textContent).toBe("+1.00");
      expect(screen.getByTestId("pathway-prediction-label").textContent).toBe("approach");
    });

    it("adds the intercept to the prediction label the search filters on", async () => {
      window.location.hash = "#dataset=alien&view=fields";
      render(<App />);
      await resolveNext("alien", index);

      fireEvent.change(screen.getByRole("textbox"), { target: { value: "pathway_prediction_label:approach" } });

      expect(screen.getByTestId("fields-scope").textContent).toContain("1 of 1 conversations");
    });
  });

  it("offers a Network view in the toggle and switches to it", async () => {
    render(<App />);
    await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));

    fireEvent.click(screen.getByRole("button", { name: "Network" }));

    expect(screen.getByTestId("network-view")).toBeDefined();
    expect(window.location.hash).toContain("view=network");
  });

  it("shows the empty state in the Network view for a dataset with no description", async () => {
    window.location.hash = "#view=network";
    render(<App />);
    await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));

    expect(screen.getByText("This dataset doesn't describe its network.")).toBeInTheDocument();
  });

  it("draws the dataset named in the hash in the Network view", async () => {
    window.location.hash = "#dataset=alien&view=network";
    render(<App />);
    const index = makeIndex("alien-fa-4", alienItem, alienAttributes);
    index.metadata.layers = [{ name: "Constructed neurons", size: 14, activation_offset: 0 }];
    await resolveNext("alien", index);

    expect(screen.getByText("Constructed neurons")).toBeInTheDocument();
    expect(window.location.hash).toContain("view=network");
  });

  it("draws the dataset's weights in the Network view", async () => {
    window.location.hash = "#dataset=alien&view=network";
    render(<App />);
    const index = makeIndex("alien-fa-4", alienItem, alienAttributes);
    index.metadata.layers = [{ name: "Input words", size: 2 }, { name: "Output", size: 1 }];
    index.metadata.network = {
      vocabulary: ["a", "b"], layers: [{ weights: [[1, -1]], biases: [0], activation: "linear" }],
    };
    await resolveNext("alien", index);

    expect(screen.getAllByTestId("network-edge")).toHaveLength(2);
  });

  it("follows a dataset switch in the Network view", async () => {
    window.location.hash = "#view=network";
    render(<App />);
    await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "alien" } });
    const index = makeIndex("alien-fa-4", alienItem, alienAttributes);
    index.metadata.layers = [{ name: "Constructed neurons", size: 14, activation_offset: 0 }];
    await resolveNext("alien", index);

    expect(screen.getByText("Constructed neurons")).toBeInTheDocument();
    expect(window.location.hash).toContain("dataset=alien");
  });

  it("degrades an unknown view name to explore rather than showing nothing", async () => {
    window.location.hash = "#view=not_a_real_view";
    render(<App />);
    await resolveNext("yelp", makeIndex("yelp-fit", yelpItem));

    expect(screen.queryByTestId("fields-view")).toBeNull();
    expect(screen.queryByTestId("correlations-view")).toBeNull();
    expect(window.location.hash).not.toContain("not_a_real_view");
  });
});
