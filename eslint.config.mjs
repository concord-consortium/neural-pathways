// @ts-check

import stylisticEslintPlugin from "@stylistic/eslint-plugin";
import globals from "globals";
import jest from "eslint-plugin-jest";
import json from "@eslint/json";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import testingLibrary from "eslint-plugin-testing-library";
import tsParser from "@typescript-eslint/parser";
import { configs as tsConfigs } from "typescript-eslint";
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import comments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import { flatConfigs as importPluginConfig } from "eslint-plugin-import";
import fs from "node:fs";
import path from "node:path";

// Reviewed code may not depend on unreviewed code. Student-facing code (src/app, src/views,
// src/core) must not depend on the research code in src/lab, and views are independent of each
// other and of the app shell. The dataset generator (generator/) writes the data students see,
// so it is reviewed too and imports only itself and src/core. See src/core/README.md.
// The view folders are read once, when the config loads. A long-running editor ESLint server
// won't enforce the sibling-view rule for a new view folder until it restarts; CI is unaffected.
const viewsDir = path.join(import.meta.dirname, "src/views");
const viewFolders = fs.existsSync(viewsDir)
  ? fs.readdirSync(viewsDir, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name)
  : [];
const sourceExtensions = "{ts,tsx,mts,cts,js,jsx,mjs,cjs}";
const boundaryMessage = "Reviewed code may not import this. See src/core/README.md.";
const importBoundaryZones = [
  // Allow-list: each area may import only the listed folders and packages. Everything else in the
  // repo (src/lab, scripts, src/test, playwright, root files, any new folder) is off limits.
  {
    target: "./src/app", from: "./", message: boundaryMessage,
    except: ["./src/app", "./src/views", "./src/core", "./node_modules"],
  },
  {
    target: "./src/views", from: "./", message: boundaryMessage,
    except: ["./src/views", "./src/core", "./node_modules"],
  },
  {
    target: "./src/core", from: "./", message: boundaryMessage,
    except: ["./src/core", "./node_modules"],
  },
  {
    target: "./generator", from: "./", message: boundaryMessage,
    except: ["./generator", "./src/core", "./node_modules"],
  },
  // A view may not import from a sibling view; shared code belongs in src/core.
  ...viewFolders.map(name => ({
    target: `./src/views/${name}`,
    from: "./src/views",
    except: [`./${name}`],
    message: "A view may not import from another view; move shared code to src/core.",
  })),
  // Files directly in src/views belong to no view and may not import any view.
  {
    target: `./src/views/*.${sourceExtensions}`,
    from: "./src/views/*/**",
    message: "Put view code in a view folder; move shared code to src/core.",
  },
];

export default defineConfig(
  {
    name: "ignore dist and node_modules",
    ignores: ["dist/", "node_modules/", ".vscode/", "old.*", "playwright-report/", "test-results/"]
  },
  {
    name: "shared JS/TS configs",
    files: [`**/*.${sourceExtensions}`],
    extends: [
      js.configs.recommended,
      tsConfigs.recommended,
      tsConfigs.stylistic,
      comments.recommended,
      importPluginConfig.recommended,
      importPluginConfig.typescript,
      react.configs.flat?.recommended,
      reactHooks.configs.flat["recommended-latest"],
    ],
  },
  {
    name: "browser files",
    files: ["src/**"],
    languageOptions: {
      globals: globals.browser
    }
  },
  {
    name: "general rules",
    files: [`**/*.${sourceExtensions}`],
    plugins: {
      "@stylistic": stylisticEslintPlugin,
    },
    languageOptions: {
      parser: tsParser,
      ecmaVersion: 2018,
      sourceType: "module",
    },
    linterOptions: {
      reportUnusedDisableDirectives: false
    },
    settings: {
      "import/parsers": {
        "@typescript-eslint/parser": [".ts", ".tsx"]
      },
      "import/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: "."
        }
      },
      react: {
        pragma: "React",
        version: "detect"
      }
    },
    rules: {
      "@typescript-eslint/explicit-module-boundary-types": "off",
      "@typescript-eslint/no-confusing-non-null-assertion": "error",
      "@typescript-eslint/no-empty-interface": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-require-imports": "error",
      "@typescript-eslint/no-shadow": ["error", { builtinGlobals: false, hoist: "all", allow: [] }],
      "@typescript-eslint/no-unused-vars": ["warn", { args: "none", ignoreRestSiblings: true }],
      "@stylistic/semi": ["warn", "always"],
      "curly": ["error", "multi-line", "consistent"],
      "dot-notation": "error",
      "eol-last": "warn",
      "eqeqeq": ["error", "smart"],
      "@eslint-community/eslint-comments/no-unused-disable": "off",   // enabled in eslint.build.config.mjs
      // Note: this has caused slowdowns in large projects
      "import/no-cycle": "warn",      
      // Note: this has caused problems with overridden or aliased dependencies 
      // like the Concord mobx-state-tree override
      "import/no-extraneous-dependencies": "warn",
      "import/no-useless-path-segments": "warn",
      "@stylistic/jsx-quotes": ["error", "prefer-double"],
      "max-len": ["warn", { code: 120, ignoreUrls: true }],
      "no-bitwise": "error",
      "no-debugger": "off",
      "no-duplicate-imports": "error",
      "no-sequences": "error",
      "no-shadow": "off", // superseded by @typescript-eslint/no-shadow
      "no-tabs": "error",
      "no-unneeded-ternary": "error",
      // there is a recommended typescript rule for this too, so this might be redundant
      "no-unused-expressions": ["error", { allowShortCircuit: true }], 
      "no-unused-vars": "off",  // superseded by @typescript-eslint/no-unused-vars
      "no-useless-call": "error",
      "no-useless-concat": "error",
      "no-useless-rename": "error",
      "no-useless-return": "error",
      "no-var": "error",
      "no-whitespace-before-property": "error",
      "object-shorthand": "error",
      "prefer-const": ["error", { destructuring: "all" }],
      "prefer-object-spread": "error",
      "prefer-regex-literals": "error",
      "prefer-rest-params": "error",
      "prefer-spread": "error",
      "quotes": ["error", "double", { allowTemplateLiterals: true, avoidEscape: true }],
      "radix": "error",
      "react/jsx-closing-tag-location": "error",
      "react/jsx-handler-names": "off",
      "react/jsx-no-useless-fragment": "error",
      "react/no-access-state-in-setstate": "error",
      "react/no-danger": "error",
      "react/no-unsafe": ["off", { checkAliases: true }],
      "react/no-unused-state": "error",
      "react/prop-types": "off",
      "react/react-in-jsx-scope": "off",
    },
  },
  // The projectService is required to use the @typescript-eslint/prefer-optional-chain rule
  // The projectService does not work well with files that aren't configured by a tsconfig.json
  // file, so we only apply it to the files in src.
  {
    name: "rules only for project typescript files",
    files: ["src/**/*.ts", "src/**/*.tsx"],
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
    rules: {
      "@typescript-eslint/prefer-optional-chain": "warn",
    }
  },
  {
    name: "reviewed-code import boundary",
    files: [`src/**/*.${sourceExtensions}`, `generator/**/*.${sourceExtensions}`],
    rules: {
      "import/no-restricted-paths": ["error", {
        basePath: import.meta.dirname,
        zones: importBoundaryZones,
      }],
    },
  },
  {
    name: "reviewed-code import boundary may not be disabled",
    files: [`src/{app,views,core}/**/*.${sourceExtensions}`, `generator/**/*.${sourceExtensions}`],
    rules: {
      "@eslint-community/eslint-comments/no-restricted-disable": ["error", "import/no-restricted-paths"],
    },
  },
  {
    name: "rules specific to Jest tests",
    files: ["src/**/*.test.*"],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest
      }
    },
    // ts eslint's config function adds back in the `extends` feature of the older eslint
    extends: [
      jest.configs["flat/recommended"],
      testingLibrary.configs["flat/react"]
    ],
    rules: {
      "@typescript-eslint/no-non-null-assertion": "off",
      // require() can be useful in mocking
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/no-var-requires": "off",
      "jest/no-done-callback": "off"
    }
  },
  {
    name: "rules specific to Playwright tests",
    files: ["playwright/**"],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      // Playwright fixtures use a `use()` callback that triggers this rule
      "react-hooks/rules-of-hooks": "off",
    },
  },
  {
    name: "Playwright tests import the shared fixture",
    files: ["playwright/**"],
    ignores: ["playwright/lib/base-url.ts"],
    rules: {
      "no-restricted-imports": ["error", { paths: [{
        name: "@playwright/test",
        importNames: ["test"],
        message: "Import test from playwright/lib/base-url.ts, which collects coverage and sets the dev server URL.",
      }] }],
    },
  },
  {
    name: "json files",
    files: ["**/*.json"],
    ignores: ["package-lock.json"],
    // @ts-expect-error @eslint/json types don't align with eslint's Plugin type yet
    plugins: { json },
    language: "json/json",
    rules: {
      "json/no-duplicate-keys": "error",
      "json/no-empty-keys": "error",
    },
  },
  {
    // TypeScript reads its config files as JSON with comments.
    name: "tsconfig files",
    files: ["**/tsconfig*.json"],
    language: "json/jsonc",
  },
  { 
    name: "eslint configs",
    files: ["eslint.*.mjs"],
    languageOptions: {
      globals: {
        ...globals.node
      },      
    },
  },    
  {
    name: "webpack configs",
    files: ["webpack.config.js"],
    languageOptions: {
      globals: {
        ...globals.node
      },      
    },
    rules: {
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/no-var-requires": "off",
      "quotes": ["error", "single", { allowTemplateLiterals: true, avoidEscape: true }],
    }
  },
  {
    // Jest transforms, which Node loads as CommonJS.
    name: "jest transforms",
    files: ["jest/svg-transform.js", "jest/md-transform.js"],
    languageOptions: {
      globals: {
        ...globals.node
      },
    },
    rules: {
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/no-var-requires": "off",
      "quotes": ["error", "single"],
    }
  },
  {
    name: "postcss",
    files: ["postcss.config.js"],
    languageOptions: {
      globals: {
        ...globals.node
      },      
    },
    rules: {
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/no-var-requires": "off",
      "quotes": ["error", "single"],
    }
  },
  {
    name: "generator and analysis scripts",
    files: ["generator/**/*.ts", "scripts/**/*.ts"],
    languageOptions: {
      globals: {
        ...globals.node
      },
    },
    rules: {
      // The generator's whole user interface is its printed run summary, and the analysis
      // scripts report the same way.
      "no-console": "off",
    },
  },
  {
    name: "rules specific to generator and analysis tests",
    files: ["generator/**/*.test.ts", "scripts/**/*.test.ts"],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest
      }
    },
    extends: [
      jest.configs["flat/recommended"]
    ],
    rules: {
      "@typescript-eslint/no-non-null-assertion": "off",
      "jest/expect-expect": ["warn", { assertFunctionNames: ["expect", "expectMatrixClose"] }]
    }
  },
);
