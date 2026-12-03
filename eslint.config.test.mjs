// Checks that the import rules in eslint.config.mjs still catch violations: the reviewed-code import
// boundary, and the rule that Playwright tests import the shared fixture. A rule whose files glob
// matches nothing is silent, so a config refactor could otherwise disable one unnoticed.
// Run with `npm run lint:boundary`. This is not a jest test because ESLint loads its .mjs config
// with a dynamic import.
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ESLint } from "eslint";

const root = import.meta.dirname;
// Throwaway files to import, so the tests don't depend on real files that later move (lab code
// is promoted to core, for example). An import of a missing file is not flagged at all.
// The views must exist before the config loads, since it lists the view folders.
const viewA = path.join(root, "src/views/boundary-test-a");
const viewB = path.join(root, "src/views/boundary-test-b");
const labDir = path.join(root, "src/lab/boundary-test");
const scriptsDir = path.join(root, "scripts/boundary-test");
const generatorDir = path.join(root, "generator/boundary-test");
const fixtureDirs = [viewA, viewB, labDir, scriptsDir, generatorDir];

let eslint;

before(() => {
  fs.mkdirSync(path.join(viewA, "sub"), { recursive: true });
  fs.mkdirSync(viewB, { recursive: true });
  fs.mkdirSync(labDir, { recursive: true });
  fs.mkdirSync(scriptsDir, { recursive: true });
  fs.mkdirSync(generatorDir, { recursive: true });
  fs.writeFileSync(path.join(viewA, "sub/inner.js"), "export const inner = 1;\n");
  fs.writeFileSync(path.join(viewB, "b.js"), "export const b = 1;\n");
  fs.writeFileSync(path.join(labDir, "lab.js"), "export const lab = 1;\n");
  fs.writeFileSync(path.join(scriptsDir, "script.js"), "export const script = 1;\n");
  fs.writeFileSync(path.join(generatorDir, "gen.js"), "export const gen = 1;\n");
  // import/no-cycle crashes on lintText input.
  eslint = new ESLint({ cwd: root, overrideConfig: { rules: { "import/no-cycle": "off" } } });
});

after(() => {
  for (const dir of fixtureDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// Lints `code` as if it lived at `file` and returns the boundary errors.
async function boundaryErrors(file, code) {
  const [result] = await eslint.lintText(code, { filePath: path.join(root, file) });
  return result.messages.filter(m => m.ruleId === "import/no-restricted-paths"
    || m.ruleId === "@eslint-community/eslint-comments/no-restricted-disable");
}

const forbidden = [
  ["src/core/x.js", "../lab/boundary-test/lab"],
  ["src/core/x.js", "../../scripts/boundary-test/script"],
  ["src/core/x.js", "../test/setupTests"],
  ["src/core/x.js", "../../playwright.config"],
  ["src/core/x.js", "../app/README.md"],
  ["src/core/x.js", "../views/boundary-test-b/b"],
  ["src/core/x.mjs", "../lab/boundary-test/lab"],
  ["src/views/boundary-test-a/x.js", "../../lab/boundary-test/lab"],
  ["src/views/boundary-test-a/x.js", "../../app/README.md"],
  ["src/views/boundary-test-a/x.js", "../boundary-test-b/b"],
  ["src/views/x.js", "./boundary-test-b/b"],
  ["src/app/x.js", "../lab/boundary-test/lab"],
  ["src/app/x.js", "../../scripts/boundary-test/script"],
  ["generator/x.js", "../src/lab/boundary-test/lab"],
  ["generator/x.js", "../scripts/boundary-test/script"],
  ["generator/x.js", "../src/app/README.md"],
  ["generator/x.js", "../src/test/setupTests"],
  ["generator/alien/x.ts", "../../src/lab/boundary-test/lab"],
  ["src/core/x.js", "../../generator/boundary-test/gen"],
  ["src/app/x.js", "../../generator/boundary-test/gen"],
];

const allowed = [
  ["src/core/x.js", "react"],
  ["src/core/x.js", "node:fs"],
  ["src/core/x.js", "./README.md"],
  ["src/views/boundary-test-a/x.js", "./sub/inner"],
  ["src/views/boundary-test-a/x.js", "../../core/README.md"],
  ["src/app/x.js", "../views/boundary-test-b/b"],
  ["src/app/x.js", "../core/README.md"],
  ["src/lab/x.js", "../../scripts/boundary-test/script"],
  ["generator/x.js", "../src/core/README.md"],
  ["generator/x.js", "./boundary-test/gen"],
  ["generator/x.js", "fs"],
  ["generator/x.js", "node:path"],
  ["scripts/analysis/x.js", "../../generator/boundary-test/gen"],
  ["scripts/analysis/x.js", "../../src/lab/boundary-test/lab"],
];

describe("reviewed-code import boundary", () => {
  for (const [file, source] of forbidden) {
    it(`forbids ${file} importing ${source}`, async () => {
      const errors = await boundaryErrors(file, `export * from "${source}";\n`);
      assert.equal(errors.length, 1, JSON.stringify(errors));
    });
  }

  for (const [file, source] of allowed) {
    it(`allows ${file} importing ${source}`, async () => {
      const errors = await boundaryErrors(file, `export * from "${source}";\n`);
      assert.deepEqual(errors, []);
    });
  }

  it("forbids disabling the rule in student-facing code", async () => {
    const code = `// eslint-disable-next-line import/no-restricted-paths\nexport * from "../lab/boundary-test/lab";\n`;
    const errors = await boundaryErrors("src/core/x.js", code);
    assert.deepEqual(errors.map(e => e.ruleId), ["@eslint-community/eslint-comments/no-restricted-disable"]);
  });

  it("forbids disabling the rule in the generator", async () => {
    const code = "// eslint-disable-next-line import/no-restricted-paths\n"
      + `export * from "../src/lab/boundary-test/lab";\n`;
    const errors = await boundaryErrors("generator/x.js", code);
    assert.deepEqual(errors.map(e => e.ruleId), ["@eslint-community/eslint-comments/no-restricted-disable"]);
  });
});

// Lints `code` as if it lived at `file` and returns the shared-fixture errors.
async function fixtureErrors(file, code) {
  const [result] = await eslint.lintText(code, { filePath: path.join(root, file) });
  return result.messages.filter(m => m.ruleId === "no-restricted-imports");
}

describe("Playwright tests import the shared fixture", () => {
  it("forbids a test importing test from @playwright/test", async () => {
    const errors = await fixtureErrors("playwright/x.test.ts", `import { test } from "@playwright/test";\n`);
    assert.equal(errors.length, 1, JSON.stringify(errors));
  });

  it("allows the shared fixture importing test from @playwright/test", async () => {
    const errors = await fixtureErrors("playwright/lib/base-url.ts", `import { test } from "@playwright/test";\n`);
    assert.deepEqual(errors, []);
  });

  it("allows a test importing expect from @playwright/test", async () => {
    const errors = await fixtureErrors("playwright/x.test.ts", `import { expect } from "@playwright/test";\n`);
    assert.deepEqual(errors, []);
  });
});
