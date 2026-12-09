/**
 * @jest-environment node
 */
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { writeDataset } from "../alien/emit";
import { checkAppReadsDataset } from "./app-check";
import { generateTrained } from "./pipeline";
import { tiny } from "./test-config";

const run = generateTrained(tiny);
const dirs: string[] = [];

function written(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "alien-trained-app-check-"));
  dirs.push(dir);
  writeDataset(dir, run.dataset);
  return dir;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function edit(dir: string, file: string, change: (json: any) => void): void {
  const full = path.join(dir, file);
  const json = JSON.parse(fs.readFileSync(full, "utf8"));
  change(json);
  fs.writeFileSync(full, JSON.stringify(json));
}

describe("checkAppReadsDataset", () => {
  it("passes on the files the generator writes", () => {
    const result = checkAppReadsDataset(written());
    expect(result.name).toBe("app-reads-the-files");
    expect(result.passed).toBe(true);
    expect(result.detail).toContain(`0 of ${tiny.conversationCount} classifications differ`);
    expect(result.detail).toContain(`over ${tiny.conversationCount} conversations`);
    expect(result.detail).toContain("0 duplicate and 0 misplaced");
  });

  it("fails when a recorded classification isn't what the app's forward pass gives", () => {
    const dir = written();
    edit(dir, "index.json", index => {
      index.reviews[0].classification = 1 - index.reviews[0].classification;
    });
    const result = checkAppReadsDataset(dir);
    expect(result.passed).toBe(false);
    expect(result.detail).toContain(`1 of ${tiny.conversationCount} classifications differ`);
  });

  it("fails when a recorded probability doesn't match the network's log-odds", () => {
    const dir = written();
    edit(dir, "index.json", index => {
      index.reviews[0].classification_probability = 0.5;
    });
    expect(checkAppReadsDataset(dir).passed).toBe(false);
  });

  it("fails when a recorded activation isn't the network's first layer", () => {
    const dir = written();
    const file = fs.readdirSync(path.join(dir, "activations")).sort()[0];
    edit(dir, path.join("activations", file), bucket => {
      bucket.reviews[0].activations[0] += 0.01;
    });
    expect(checkAppReadsDataset(dir).passed).toBe(false);
  });

  it("fails when a conversation has no recorded activations", () => {
    const dir = written();
    const file = fs.readdirSync(path.join(dir, "activations")).sort()[0];
    edit(dir, path.join("activations", file), bucket => {
      bucket.reviews.shift();
    });
    const result = checkAppReadsDataset(dir);
    expect(result.passed).toBe(false);
    expect(result.detail).toContain(`over ${tiny.conversationCount - 1} conversations`);
  });

  it("fails when a second record for one conversation takes another's place", () => {
    const dir = written();
    const file = fs.readdirSync(path.join(dir, "activations")).sort()
      .find(name => JSON.parse(fs.readFileSync(path.join(dir, "activations", name), "utf8")).reviews.length > 1);
    edit(dir, path.join("activations", file as string), bucket => {
      bucket.reviews[1] = bucket.reviews[0];
    });
    const result = checkAppReadsDataset(dir);
    expect(result.passed).toBe(false);
    expect(result.detail).toContain(`over ${tiny.conversationCount - 1} conversations`);
    expect(result.detail).toContain("1 duplicate and 0 misplaced");
  });

  it("fails when a record is in a file its id doesn't name, though every id is read once", () => {
    const dir = written();
    const [first, second] = fs.readdirSync(path.join(dir, "activations")).sort();
    let moved: unknown;
    edit(dir, path.join("activations", first), bucket => {
      moved = bucket.reviews.shift();
    });
    edit(dir, path.join("activations", second), bucket => {
      bucket.reviews.push(moved);
    });
    const result = checkAppReadsDataset(dir);
    expect(result.passed).toBe(false);
    expect(result.detail).toContain(`over ${tiny.conversationCount} conversations`);
    expect(result.detail).toContain("0 duplicate and 1 misplaced");
  });

  it("fails, giving the reason, when the app's loader rejects the index", () => {
    const dir = written();
    edit(dir, "index.json", index => {
      index.metadata.attributes.push(index.metadata.attributes[0]);
    });
    const result = checkAppReadsDataset(dir);
    expect(result.passed).toBe(false);
    expect(result.detail).toContain("the app's loader fails: Duplicate attribute key");
  });
});
