import { multipleRegression, logisticRegression, STANDARD_L2_C } from "./regression";
import { mean, standardDeviation } from "./statistics";

describe("multipleRegression", () => {
  it("recovers R-squared of 1 for an exact linear relationship", () => {
    const X = [[1], [2], [3], [4], [5]];
    const y = [3, 5, 7, 9, 11];
    const result = multipleRegression(X, y);
    expect(result).not.toBeNull();
    expect((result as { rSquared: number }).rSquared).toBeCloseTo(1, 8);
  });

  it("gives a standardized beta of 1 for a single perfect predictor", () => {
    const result = multipleRegression([[1], [2], [3], [4], [5]], [3, 5, 7, 9, 11]);
    expect((result as { terms: { beta: number }[] }).terms[0].beta).toBeCloseTo(1, 8);
  });

  it("gives a negative beta for an inverse relationship", () => {
    const result = multipleRegression([[1], [2], [3], [4], [5]], [11, 9, 7, 5, 3]);
    expect((result as { terms: { beta: number }[] }).terms[0].beta).toBeCloseTo(-1, 8);
  });

  it("matches the squared correlation for a single predictor", () => {
    const X = [[1], [2], [3], [4], [5], [6]];
    const y = [2, 1, 4, 3, 6, 5];
    // Sxy = 14.5, Sxx = Syy = 17.5 -> r = 0.8285714, so R^2 = 0.6865306
    const result = multipleRegression(X, y) as { rSquared: number };
    expect(result.rSquared).toBeCloseTo(0.68653, 4);
  });

  it("labels terms by index when no labels are supplied", () => {
    const result = multipleRegression([[1, 2], [2, 1], [3, 5], [4, 3], [5, 9]], [1, 2, 3, 4, 5]);
    expect((result as { terms: { label: string }[] }).terms).toHaveLength(2);
  });

  it("splits credit between two predictors that both carry signal", () => {
    const X = [[1, 5], [2, 3], [3, 8], [4, 2], [5, 9], [6, 1]];
    const y = [2, 3, 6, 5, 9, 6];
    const result = multipleRegression(X, y) as { rSquared: number; terms: { beta: number }[] };
    expect(result.rSquared).toBeGreaterThan(0);
    expect(result.rSquared).toBeLessThanOrEqual(1);
    expect(result.terms).toHaveLength(2);
  });

  it("reports degrees of freedom as n minus k minus 1", () => {
    const X = [[1, 5], [2, 3], [3, 8], [4, 2], [5, 9], [6, 1]];
    const result = multipleRegression(X, [2, 3, 6, 5, 9, 6]) as { df: number; n: number };
    expect(result.n).toBe(6);
    expect(result.df).toBe(3);
  });

  it("gives a partial correlation equal to the simple correlation with one predictor", () => {
    // With a single predictor there is nothing to partial out, so |partial r|
    // must come back as the plain correlation, 0.8285714.
    const X = [[1], [2], [3], [4], [5], [6]];
    const y = [2, 1, 4, 3, 6, 5];
    const result = multipleRegression(X, y) as { terms: { partialR: number }[] };
    expect(Math.abs(result.terms[0].partialR)).toBeCloseTo(0.82857, 4);
  });

  it("keeps every partial correlation within [-1, 1]", () => {
    const X = [[1, 5], [2, 3], [3, 8], [4, 2], [5, 9], [6, 1]];
    const result = multipleRegression(X, [2, 3, 6, 5, 9, 6]) as {
      terms: { partialR: number }[];
    };
    for (const term of result.terms) {
      expect(Math.abs(term.partialR)).toBeLessThanOrEqual(1);
    }
  });

  it("returns null when the target has zero variance", () => {
    expect(multipleRegression([[1], [2], [3], [4]], [5, 5, 5, 5])).toBeNull();
  });

  it("returns null when there are too few rows for the terms", () => {
    expect(multipleRegression([[1, 2], [2, 1]], [1, 2])).toBeNull();
  });

  it("returns null for an empty design", () => {
    expect(multipleRegression([], [])).toBeNull();
  });

  it("returns null when two predictors are perfectly collinear", () => {
    const X = [[1, 2], [2, 4], [3, 6], [4, 8], [5, 10]];
    expect(multipleRegression(X, [1, 3, 2, 5, 4])).toBeNull();
  });

  it("rejects a fit whose raw R-squared overshoots 1 by more than rounding noise", () => {
    // Five predictors, the fifth built as the sum of the other four plus a sliver of
    // noise: not an exact duplicate of any single column (so design-matrix.ts's
    // pairwise duplicate check would not catch it), but collinear enough as a set
    // that the correlation matrix is ill-conditioned. It still clears
    // PIVOT_TOLERANCE, so invertSymmetric returns an answer — just one imprecise
    // enough that beta blows up (coefficients past 30 in magnitude) and the raw R^2
    // computed from beta . c lands at roughly 1.0000028, not merely a rounding hair
    // over 1. That must be rejected rather than clamped down to a confident 1.000.
    const X = [
      [-2.5043631938772104, 1.7995262177658855, -3.4243023388200915, 0.288333895284838, -3.8407006260809933],
      [-4.742754101633445, 1.5878677398841212, 4.813236300746555, -3.6203765862716253, -1.9620465238429197],
      [-4.570918418267238, 4.620609287927211, 0.6186127688822396, 3.699322048900333, 4.3676872473779405],
      [1.5703840584356266, -4.527359008568972, -1.6739344581374593, 2.6559388673193474, -1.9748587583169577],
      [-4.387544393254232, 4.213238064764644, 4.605410103502408, -4.059125184574689, 0.37187015967100534],
      [3.6150184313836595, 0.5477845694626615, 3.756115440631339, -3.02503198293272, 4.893948518436021],
      [-4.439039230085462, 0.5270564581859194, -3.78282308521812, -0.7936447839223054, -8.488376834063443],
      [-3.8405701512659762, 3.743766550321024, -4.301535784872964, -0.3344339110583222, -4.732838649213627],
      [-2.009692786731614, -2.4927437293775117, 4.1207855982337085, -1.6952437147010317, -2.07688427384358],
      [0.5385750557941271, 1.465429070622395, 4.34055328804094, -4.861158728534896, 1.4834578982923579],
    ];
    const y = [
      -3.3449739257988758, -0.15638568213821652, -1.5394933635593024, -0.25058061163485906,
      0.146329154130797, 4.177923946680172, -4.9550303221528855, -4.543439159980598,
      0.8467631041140276, 2.592818248307596,
    ];
    expect(multipleRegression(X, y)).toBeNull();
  });
});

describe("logisticRegression", () => {
  it("finds a positive coefficient for a separating predictor", () => {
    const X = [[-3], [-2], [-1], [1], [2], [3]];
    const y = [0, 0, 0, 1, 1, 1];
    const result = logisticRegression(X, y);
    expect(result).not.toBeNull();
    expect((result as { terms: { coefficient: number }[] }).terms[0].coefficient)
      .toBeGreaterThan(0);
  });

  it("finds a negative coefficient when the relationship inverts", () => {
    const X = [[-3], [-2], [-1], [1], [2], [3]];
    const result = logisticRegression(X, [1, 1, 1, 0, 0, 0]) as {
      terms: { coefficient: number }[];
    };
    expect(result.terms[0].coefficient).toBeLessThan(0);
  });

  it("reports accuracy above the baseline for a predictive model", () => {
    const X = [[-3], [-2], [-1], [1], [2], [3]];
    const result = logisticRegression(X, [0, 0, 0, 1, 1, 1]) as {
      accuracy: number; baselineAccuracy: number;
    };
    expect(result.accuracy).toBeCloseTo(1, 6);
    expect(result.baselineAccuracy).toBeCloseTo(0.5, 6);
  });

  it("reports the majority-class rate as the baseline", () => {
    const X = [[-3], [-2], [-1], [1], [2], [3], [4], [5]];
    const y = [0, 0, 1, 1, 1, 1, 1, 1];
    const result = logisticRegression(X, y) as { baselineAccuracy: number };
    expect(result.baselineAccuracy).toBeCloseTo(0.75, 6);
  });

  it("reports accuracy no better than baseline for an unrelated predictor", () => {
    const X = [[1], [-1], [1], [-1], [1], [-1], [1], [-1]];
    const y = [0, 0, 1, 1, 0, 0, 1, 1];
    const result = logisticRegression(X, y) as { accuracy: number; baselineAccuracy: number };
    expect(result.accuracy).toBeLessThanOrEqual(result.baselineAccuracy + 1e-9);
  });

  it("returns n as the number of rows", () => {
    const X = [[-3], [-2], [-1], [1], [2], [3]];
    expect((logisticRegression(X, [0, 0, 0, 1, 1, 1]) as { n: number }).n).toBe(6);
  });

  it("returns null when the target is all one class", () => {
    expect(logisticRegression([[1], [2], [3], [4]], [1, 1, 1, 1])).toBeNull();
  });

  it("returns null when the target is not binary", () => {
    expect(logisticRegression([[1], [2], [3], [4]], [0, 1, 2, 1])).toBeNull();
  });

  it("returns null for an empty design", () => {
    expect(logisticRegression([], [])).toBeNull();
  });

  it("returns null when there are too few rows for the terms", () => {
    expect(logisticRegression([[1, 2], [2, 1]], [0, 1])).toBeNull();
  });

  it("recodes a non-0/1 binary target consistently with the equivalent 0/1 target", () => {
    // A filter like review_stars:[1 TO 2] yields a target of {1, 2}, not {0, 1}. The
    // fit should treat that the same as {0, 1}: same separating relationship, same
    // sign of the coefficient.
    const X = [[-3], [-2], [-1], [1], [2], [3]];
    const zeroOne = logisticRegression(X, [0, 0, 0, 1, 1, 1]) as { terms: { coefficient: number }[] };
    const oneTwo = logisticRegression(X, [1, 1, 1, 2, 2, 2]) as { terms: { coefficient: number }[] };
    expect(zeroOne).not.toBeNull();
    expect(oneTwo).not.toBeNull();
    expect(Math.sign(oneTwo.terms[0].coefficient)).toBe(Math.sign(zeroOne.terms[0].coefficient));
  });
});

describe("logisticRegression options", () => {
  const sigmoid = (v: number) => 1 / (1 + Math.exp(-v));

  /** Deterministic pseudo-random numbers in [0, 1). */
  function makeRandom(seed: number): () => number {
    let state = seed;
    return () => {
      state = (state * 1664525 + 1013904223) % 4294967296;
      return state / 4294967296;
    };
  }

  /** Two predictor columns, each standardized to mean 0 and n-1 standard deviation 1. */
  function standardizedPair(rows: number): number[][] {
    const random = makeRandom(7);
    const raw = Array.from({ length: rows }, () => [random() * 10 - 3, random() * 4 + 1]);
    const means = [0, 1].map(j => mean(raw.map(row => row[j])));
    const sds = [0, 1].map(j => standardDeviation(raw.map(row => row[j])));
    return raw.map(row => row.map((value, j) => (value - means[j]) / sds[j]));
  }

  const probabilityFixture = () => {
    const X = standardizedPair(400);
    const y = X.map(([z0, z1]) => sigmoid(0.3 + 1.5 * z0 - 0.5 * z1));
    return { X, y };
  };

  it("fits without a penalty when no options are passed", () => {
    const X = [[-3], [-2], [-1], [1], [2], [3], [4], [5]];
    const y = [0, 0, 1, 0, 1, 1, 0, 1];
    const plain = logisticRegression(X, y);
    const withEmpty = logisticRegression(X, y, {});
    expect(plain).not.toBeNull();
    expect(withEmpty?.terms.map(t => t.coefficient)).toEqual(plain?.terms.map(t => t.coefficient));
  });

  it("converges on separable data with an L2 penalty", () => {
    const random = makeRandom(11);
    const X = Array.from({ length: 200 }, () => [random() * 2 - 1, random()]);
    const y = X.map(row => (row[0] > 0 ? 1 : 0));
    expect(logisticRegression(X, y)?.converged).toBe(false);
    const penalized = logisticRegression(X, y, { l2C: STANDARD_L2_C });
    expect(penalized?.converged).toBe(true);
    penalized?.terms.forEach(t => expect(Number.isFinite(t.coefficient)).toBe(true));
  });

  it("throws for a penalty strength C that isn't finite and positive", () => {
    const X = standardizedPair(50);
    const y = X.map(([z0]) => (z0 > 0 ? 1 : 0));
    for (const l2C of [0, -1, NaN, Infinity]) {
      expect(() => logisticRegression(X, y, { l2C })).toThrow(`l2C must be a finite positive number, got ${l2C}`);
    }
  });

  it("solves scikit-learn's penalized objective: log-loss plus ||w||^2 / (2C), intercept free", () => {
    // At the optimum the gradient is zero: the residuals sum to zero (the intercept is free), and
    // each slope's residual correlation equals its weight divided by C. C = 0.5 rather than 1, so
    // a penalty of 1/(2C) or one that also shrinks the intercept fails too.
    const X = standardizedPair(300);
    const random = makeRandom(5);
    const y = X.map(([z0, z1]) => (random() < sigmoid(0.4 + 1.2 * z0 - 0.7 * z1) ? 1 : 0));
    const C = 0.5;
    const result = logisticRegression(X, y, { l2C: C });
    expect(result?.converged).toBe(true);
    const residuals = y.map((value, i) => value - sigmoid(result?.linearPredictor[i] as number));
    expect(Math.abs(residuals.reduce((sum, r) => sum + r, 0))).toBeLessThan(1e-6);
    [0, 1].forEach(j => {
      const gradient = residuals.reduce((sum, r, i) => sum + r * X[i][j], 0);
      expect(gradient).toBeCloseTo((result?.terms[j].coefficient as number) / C, 6);
    });
  });

  it("recovers the generating weights from a probability target", () => {
    const { X, y } = probabilityFixture();
    const result = logisticRegression(X, y, { probabilityTarget: true });
    expect(result).not.toBeNull();
    expect(result?.terms[0].coefficient).toBeCloseTo(1.5, 6);
    expect(result?.terms[1].coefficient).toBeCloseTo(-0.5, 6);
    expect(result?.intercept).toBeCloseTo(0.3, 6);
  });

  it("shrinks a probability-target fit slightly under the penalty", () => {
    const { X, y } = probabilityFixture();
    const free = logisticRegression(X, y, { probabilityTarget: true });
    const shrunk = logisticRegression(X, y, { probabilityTarget: true, l2C: 1 });
    [0, 1].forEach(j => {
      const unpenalized = Math.abs(free?.terms[j].coefficient as number);
      const penalized = Math.abs(shrunk?.terms[j].coefficient as number);
      expect(penalized).toBeLessThan(unpenalized);
      expect(penalized).toBeGreaterThan(0.95 * unpenalized);
    });
  });

  it("returns null for a probability target outside [0, 1]", () => {
    const above = probabilityFixture();
    above.y[3] = 1.2;
    expect(logisticRegression(above.X, above.y, { probabilityTarget: true })).toBeNull();
    const below = probabilityFixture();
    below.y[3] = -0.1;
    expect(logisticRegression(below.X, below.y, { probabilityTarget: true })).toBeNull();
  });

  it("scores a probability-target fit against the target thresholded at 0.5", () => {
    const { X, y } = probabilityFixture();
    y[0] = 0.5; // exactly 0.5 counts as class 1
    const result = logisticRegression(X, y, { probabilityTarget: true });
    expect(result).not.toBeNull();
    const classes = y.map(value => (value >= 0.5 ? 1 : 0));
    const predicted = (result?.linearPredictor as number[]).map(eta => (eta >= 0 ? 1 : 0));
    const correct = classes.filter((value, i) => value === predicted[i]).length;
    expect(result?.accuracy).toBe(correct / y.length);
    const positiveRate = mean(classes);
    expect(result?.baselineAccuracy).toBe(Math.max(positiveRate, 1 - positiveRate));
  });

  it("handles probability targets of exactly 0 and 1", () => {
    const { X, y } = probabilityFixture();
    y[0] = 0;
    y[1] = 1;
    const result = logisticRegression(X, y, { probabilityTarget: true });
    expect(result).not.toBeNull();
    result?.terms.forEach(t => expect(Number.isNaN(t.coefficient)).toBe(false));
  });

  it("returns null for a probability target with no spread", () => {
    const { X } = probabilityFixture();
    expect(logisticRegression(X, X.map(() => 0.5), { probabilityTarget: true })).toBeNull();
  });

  it("reports the linear predictor and intercept", () => {
    const { X, y } = probabilityFixture();
    const result = logisticRegression(X, y, { probabilityTarget: true });
    expect(result).not.toBeNull();
    const means = [0, 1].map(j => mean(X.map(row => row[j])));
    const sds = [0, 1].map(j => standardDeviation(X.map(row => row[j])));
    X.forEach((row, i) => {
      const expected = (result?.intercept as number) + row.reduce(
        (sum, value, j) => sum + (result?.terms[j].coefficient as number) * (value - means[j]) / sds[j], 0);
      expect(Math.abs((result?.linearPredictor[i] as number) - expected)).toBeLessThan(1e-9);
    });
  });
});
