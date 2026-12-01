import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { RegressionPanel } from "./regression-panel";
import { Series } from "../types/explorer-data";
import { buildDesignMatrix } from "../utils/design-matrix";
import { logisticRegression, STANDARD_L2_C } from "../../../core/math/regression";

const attribute = (key: string, label: string, values: (number | null)[]): Series => ({
  key, label, kind: "attribute", attributeType: "float", description: "", values,
});

const pathway = (key: string, label: string, values: (number | null)[]): Series => ({
  key, label, kind: "pathway", description: "", values,
});

// Twelve rows so df stays comfortable with interactions switched on.
const series: Series[] = [
  attribute("rating", "Rating", [1, 2, 3, 4, 5, 1, 2, 3, 4, 5, 2, 4]),
  attribute("flag", "Flag", [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 1]),
  attribute("sparse", "Sparse", [1, null, 3, null, 5, 1, 2, 3, 4, 5, 2, 4]),
  pathway("pathway_0", "P0", [2, 3, 5, 6, 9, 1, 3, 4, 6, 8, 3, 7]),
];

const renderPanel = () => render(<RegressionPanel series={series} />);

describe("RegressionPanel", () => {
  it("renders the panel", () => {
    renderPanel();
    expect(screen.getByTestId("regression-panel")).toBeDefined();
  });

  it("defaults the target to the first pathway", () => {
    renderPanel();
    expect((screen.getByTestId("regression-target") as HTMLSelectElement).value)
      .toBe("pathway_0");
  });

  it("offers a checkbox for each attribute", () => {
    renderPanel();
    expect(screen.getByTestId("predictor-toggle-rating")).toBeDefined();
    expect(screen.getByTestId("predictor-toggle-flag")).toBeDefined();
    expect(screen.getByTestId("predictor-toggle-sparse")).toBeDefined();
  });

  it("excludes an opted-out attribute from the predictor list, without dropping the others", () => {
    // The exclusion is driven by the attribute definition's excludeFromRegression
    // flag, not by any particular key, so the fixture opts out by setting the flag
    // (the dataset tests are what pin the real "prediction" attribute to it). The
    // other attributes must still render — a test that only checked the absence
    // would also pass if the whole predictor list failed to render.
    const optedOut: Series = {
      ...attribute("opted_out", "Opted out", [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]),
      excludeFromRegression: true,
    };
    render(<RegressionPanel series={[...series, optedOut]} />);
    expect(screen.queryByTestId("predictor-toggle-opted_out")).toBeNull();
    expect(screen.getByTestId("predictor-toggle-rating")).toBeDefined();
    expect(screen.getByTestId("predictor-toggle-flag")).toBeDefined();
    expect(screen.getByTestId("predictor-toggle-sparse")).toBeDefined();
  });

  it("starts with every predictor included", () => {
    renderPanel();
    expect((screen.getByTestId("predictor-toggle-rating") as HTMLInputElement).checked)
      .toBe(true);
  });

  it("names the method as least squares for a continuous target", () => {
    renderPanel();
    expect(screen.getByTestId("regression-method").textContent).toMatch(/least squares/i);
  });

  it("reports R squared for a continuous target", () => {
    renderPanel();
    expect(screen.getByTestId("regression-fit").textContent).toMatch(/R²/);
  });

  it("reports the rows used out of those available", () => {
    renderPanel();
    // "sparse" is missing twice, so listwise deletion leaves 10 of 12.
    expect(screen.getByTestId("regression-rows").textContent).toContain("10 of 12");
  });

  it("recovers rows when a costly predictor is unchecked", () => {
    renderPanel();
    fireEvent.click(screen.getByTestId("predictor-toggle-sparse"));
    expect(screen.getByTestId("regression-rows").textContent).toContain("12 of 12");
  });

  it("renders one row per retained term", () => {
    renderPanel();
    expect(screen.getByTestId("term-row-Rating")).toBeDefined();
    expect(screen.getByTestId("term-row-Flag")).toBeDefined();
  });

  it("excludes an unchecked predictor from the terms", () => {
    renderPanel();
    fireEvent.click(screen.getByTestId("predictor-toggle-rating"));
    expect(screen.queryByTestId("term-row-Rating")).toBeNull();
  });

  it("adds no interaction terms by default", () => {
    renderPanel();
    expect(screen.queryByTestId("term-row-Rating × Flag")).toBeNull();
  });

  it("adds interaction terms when the toggle is switched on", () => {
    renderPanel();
    fireEvent.click(screen.getByTestId("predictor-toggle-sparse"));
    fireEvent.click(screen.getByTestId("interactions-toggle"));
    expect(screen.getByTestId("term-row-Rating × Flag")).toBeDefined();
  });

  it("warns about multiple comparisons when interactions are on", () => {
    renderPanel();
    fireEvent.click(screen.getByTestId("predictor-toggle-sparse"));
    fireEvent.click(screen.getByTestId("interactions-toggle"));
    expect(screen.getByTestId("interactions-caution")).toBeDefined();
  });

  it("switches to logistic regression for a binary target", () => {
    renderPanel();
    fireEvent.change(screen.getByTestId("regression-target"), { target: { value: "flag" } });
    expect(screen.getByTestId("regression-method").textContent).toMatch(/logistic/i);
  });

  it("reports accuracy against a baseline for a binary target", () => {
    renderPanel();
    fireEvent.change(screen.getByTestId("regression-target"), { target: { value: "flag" } });
    expect(screen.getByTestId("regression-fit").textContent).toMatch(/accuracy/i);
    expect(screen.getByTestId("regression-fit").textContent).toMatch(/baseline/i);
  });

  it("does not offer the target as one of its own predictors", () => {
    renderPanel();
    fireEvent.change(screen.getByTestId("regression-target"), { target: { value: "flag" } });
    expect(screen.queryByTestId("predictor-toggle-flag")).toBeNull();
  });

  it("explains itself when no predictors are selected", () => {
    renderPanel();
    fireEvent.click(screen.getByTestId("predictor-toggle-rating"));
    fireEvent.click(screen.getByTestId("predictor-toggle-flag"));
    fireEvent.click(screen.getByTestId("predictor-toggle-sparse"));
    expect(screen.getByTestId("regression-unavailable")).toBeDefined();
  });

  it("renders nothing when there are no series", () => {
    const { container } = render(<RegressionPanel series={[]} />);
    // eslint-disable-next-line testing-library/no-node-access -- asserting the component renders nothing
    expect(container.firstChild).toBeNull();
  });

  it("shows a dropped column by name with its reason, not silently", () => {
    renderPanel();
    // "sparse" duplicates "rating" exactly on the rows that survive listwise
    // deletion (both were built from the same values), so it is dropped as a
    // duplicate rather than fitted.
    expect(screen.getByTestId("regression-dropped").textContent).toContain("Sparse (duplicate)");
  });

  it("sorts term rows by descending |β|, regardless of predictor order", () => {
    renderPanel();
    // With "Rating" as the target, "Sparse" (a near-exact duplicate of "Rating")
    // dominates the fit and "Flag" carries almost nothing — the reverse of their
    // checkbox order, which lists "Flag" before "Sparse".
    fireEvent.change(screen.getByTestId("regression-target"), { target: { value: "rating" } });
    const rows = screen.getAllByTestId(/^term-row-/);
    expect(rows.map(row => row.getAttribute("data-testid"))).toEqual([
      "term-row-Sparse",
      "term-row-Flag",
    ]);
  });

  it("shows finite coefficients for a target the predictors separate", () => {
    const x = [-3, -2, -1, -0.5, 0.5, 1, 2, 3, -4, 4];
    const separable: Series[] = [
      attribute("x", "X", x),
      attribute("noise", "Noise", [1, 4, 2, 5, 3, 5, 1, 2, 4, 3]),
      attribute("above", "Above", x.map(v => (v > 0 ? 1 : 0))),
    ];
    render(<RegressionPanel series={separable} />);
    fireEvent.change(screen.getByTestId("regression-target"), { target: { value: "above" } });
    const cell = within(screen.getByTestId("term-row-X")).getAllByRole("cell")[1];
    expect(Number.isFinite(Number(cell.textContent))).toBe(true);
    // The penalty keeps a separable fit settled, not running off toward infinity.
    expect(Math.abs(Number(cell.textContent))).toBeLessThan(10);
    expect(screen.getByTestId("regression-fit").textContent).not.toMatch(/did not converge/);
  });

  it("fits classification_probability logistically", () => {
    const predictor = attribute("x", "X", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const noise = attribute("z", "Z", [3, 1, 4, 1, 5, 9, 2, 6, 5, 3]);
    const probability = attribute(
      "classification_probability", "Probability",
      [0.05, 0.1, 0.2, 0.15, 0.4, 0.5, 0.7, 0.65, 0.9, 0.95],
    );
    render(<RegressionPanel series={[predictor, noise, probability]} />);
    fireEvent.change(screen.getByTestId("regression-target"), {
      target: { value: "classification_probability" },
    });
    expect(screen.getByTestId("regression-method").textContent).toMatch(/logistic/i);

    const design = buildDesignMatrix([predictor, noise], probability, false);
    const expected = logisticRegression(design.X, design.y, {
      probabilityTarget: true, l2C: STANDARD_L2_C,
    });
    expect(expected).not.toBeNull();
    for (const term of expected!.terms) {
      const label = design.columnLabels[expected!.terms.indexOf(term)];
      const cell = within(screen.getByTestId(`term-row-${label}`)).getAllByRole("cell")[1];
      expect(cell.textContent).toBe(term.coefficient.toFixed(3));
    }
  });
});
