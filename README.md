# Neural Pathways

## Source layout

| Folder | Holds |
|---|---|
| `src/app/` | The student app shell: entry point, view registry, navigation, interactive mode for the Activity Player (AP) |
| `src/views/` | One folder per lesson view |
| `src/core/` | Reviewed code shared by the app, the views and the generator |
| `src/lab/` | Research and authoring tools: the explorer, the heatmap, and their shared code |
| `generator/` | The alien dataset generators (Node): `npm run generate:alien` and, to train a model, `npm run generate:alien-trained`, whose output in `data/alien-data-3-trained/` is committed |
| `scripts/` | Analysis scripts |

Every line under `src/app/`, `src/views/`, `src/core/` and `generator/` is reviewed, and none of
it may import from `src/lab/` or `scripts/`. ESLint enforces this. See
[src/core/README.md](src/core/README.md).

The code works with four datasets: real Yelp reviews and three generated alien-conversation
datasets. See [doc/datasets.md](doc/datasets.md) for what each one is and why it exists.

The names the code and docs use for things, such as a marker or a step, and to store or to save,
are in [docs/glossary.md](docs/glossary.md). Use them, and add to it when you settle a new one.

## URLs

| URL | Shows |
|---|---|
| `index.html` | The standalone app: a list of views on the left, the first view selected |
| `index.html#view=<id>` | The standalone app with that view selected |
| `index.html?interactive=<id>` | That view alone, in interactive mode, for embedding in the Activity Player |
| `lab.html` | Links to the research tools |
| `explorer.html`, `heatmap.html` | The explorer and the heatmap |

The view ids, in lesson order, are in `VIEWS` in [src/app/views.ts](src/app/views.ts).

## Development

### Initial steps

1. Clone this repo and `cd` into it
2. Run `npm install` to pull dependencies. The project needs Node 22.18 or later
3. Run `npm start` to run `webpack-dev-server` in development mode with hot module replacement

#### Run using HTTPS

Additional steps are required to run using HTTPS.

1. install [mkcert](https://github.com/FiloSottile/mkcert) : `brew install mkcert` (install using Scoop or Chocolatey on Windows)
2. Create and install the trusted CA in keychain if it doesn't already exist:   `mkcert -install`
3. Ensure you have a `.localhost-ssl` certificate directory in your home directory (create if needed, typically `C:\Users\UserName` on Windows) and cd into that directory
4. Make the cert files: `mkcert -cert-file localhost.pem -key-file localhost.key localhost 127.0.0.1 ::1`
5. Run `npm run start:secure` to run `webpack-dev-server` in development mode with hot module replacement

Alternately, you can run secure without certificates in Chrome:
1. Enter `chrome://flags/#allow-insecure-localhost` in Chrome URL bar
2. Change flag from disabled to enabled
3. Run `npm run start:secure:no-certs` to run `webpack-dev-server` in development mode with hot module replacement

### Building

If you want to build a local version run `npm build`, it will create the files in the `dist` folder.
You *do not* need to build to deploy the code, that is automatic.  See more info in the Deployment section below.

### Notes

1. Make sure if you are using Visual Studio Code that you use the workspace version of TypeScript.
   To ensure that you are open a TypeScript file in VSC and then click on the version number next to
   `TypeScript React` in the status bar and select 'Use Workspace Version' in the popup menu.

## Deployment

S3 deployment is handled automatically by GitHub Actions using OIDC for AWS authentication.
See [doc/deploy.md](doc/deploy.md) for details on how deployment works and
[doc/deploy-setup.md](https://github.com/concord-consortium/starter-projects/blob/main/doc/deploy-setup.md) for the initial AWS setup.

Production releases to S3 are based on the contents of the /dist folder and are built automatically by GitHub Actions
for each branch and tag pushed to GitHub.

Branches are deployed to https://models-resources.concord.org/neural-pathways/branch/<name>.
If the branch name starts or ends with a number this number is stripped off.

Tags are deployed to https://models-resources.concord.org/neural-pathways/version/<name>.

To deploy a production release:

1. Increment version number in package.json
2. Create new entry in CHANGELOG.md
3. Run `git log --pretty=oneline --reverse <last release tag>...HEAD | grep '#' | grep -v Merge` and add contents (after edits if needed to CHANGELOG.md)
4. Run `npm run build`
5. Copy asset size markdown table from previous release and change sizes to match new sizes in `dist`
6. Create `release-<version>` branch and commit changes, push to GitHub, create PR and merge
7. Checkout main and pull
8. Create an annotated tag for the version, of the form `v[x].[y].[z]`, include at least the version in the tag message. On the command line this can be done with a command like `git tag -a v1.2.3 -m "1.2.3 some info about this version"`
9. Push the tag to GitHub with a command like: `git push origin v1.2.3`.
10. Use https://github.com/concord-consortium/neural-pathways/releases to make this tag into a GitHub release.
11. Run the release workflow to update https://models-resources.concord.org/neural-pathways/index.html.
    1. Navigate to the actions page in GitHub and the click the "Release" workflow. This should take you to this page: https://github.com/concord-consortium/neural-pathways/actions/workflows/release.yml. 
    2. Click the "Run workflow" menu button. 
    3. Type in the tag name you want to release for example `v1.2.3`.  (Note this won't work until the PR has been merged to main)
    4. Click the `Run Workflow` button.

### Testing

Run `npm test` to run Jest unit tests. Run `npm run test:full` to run both Jest and Playwright tests.

##### Playwright

End-to-end tests use [Playwright](https://playwright.dev/). To run them locally:

1. Install Playwright's Chromium, once: `npx playwright install chromium`
2. Start the dev server: `npm start`
3. In another terminal: `npm run test:playwright`

Or use `npm run test:playwright:open` to open the interactive test runner.

Playwright doesn't check types when it runs the tests. `npm run check:playwright` does, and CI runs it.

Import `test` from [`playwright/lib/base-url.ts`](playwright/lib/base-url.ts), not from
`@playwright/test`: its fixture sets the dev server's URL and collects coverage. Lint enforces this.

When writing Playwright tests, prefer accessible locators over CSS selectors or `data-testid` attributes.
See the [Playwright locator guide](https://playwright.dev/docs/locators#quick-guide) for the recommended priority:
`getByRole` > `getByText` > `getByLabel` > `getByPlaceholder` > `getByTestId`.

On CI, the Playwright job uploads its coverage to Codecov under the `playwright` flag. The coverage comes
from Chromium's built-in (V8) coverage, mapped to the source files by
[monocart-coverage-reports](https://github.com/cenfun/monocart-coverage-reports); see
[`playwright/lib/coverage.ts`](playwright/lib/coverage.ts).

MCR counts statement lines by parsing the code, so the `playwright` lines in Codecov closely match the
`jest` ones. Two differences remain. MCR also counts a line where an untested branch starts on its own
line, such as the `? ...` arm of a conditional, which Jest counts only as a branch. And it doesn't count
`import` lines, because webpack handles the imports itself, while Jest does; Jest hits them in every
file it loads, so this only matters for files that only Playwright runs, such as the lab's.

To collect it locally, start the dev server with `npm run start:coverage`, which builds source map files
the coverage needs, and run `npm run test:playwright:coverage`. The report is in `test-results/coverage/`.

## License

Neural Pathways is Copyright 2018 (c) by the Concord Consortium and is distributed under the [MIT license](http://www.opensource.org/licenses/MIT).

See license.md for the complete license text.
