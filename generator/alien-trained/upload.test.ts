import { CommandResult, checkVersionIsNew, uploadDataset, uploadVersionFromArgs, versionUrl } from "./upload";

const TARGET = "s3://models-resources/neural-pathways/data/alien-3-trained/v2/";

/** A runner that answers `aws s3 ls` with `listing` and `aws s3 cp` with `copy`, and records each call. */
function fakeRunner(listing: CommandResult, copy: CommandResult = { status: 0, stdout: "", stderr: "" }) {
  const calls: string[][] = [];
  const run = (command: string, args: string[]) => {
    calls.push([command, ...args]);
    return args[1] === "ls" ? listing : copy;
  };
  return { calls, run };
}

const NOTHING_THERE = { status: 1, stdout: "", stderr: "" };

describe("uploadDataset", () => {
  it("copies the folder to a new version as JSON and returns the URL the app reads", () => {
    const { calls, run } = fakeRunner(NOTHING_THERE);
    const url = uploadDataset("/out/alien-data-3-trained", "v2", run);
    expect(url).toBe("https://models-resources.s3.amazonaws.com/neural-pathways/data/alien-3-trained/v2/");
    expect(calls).toEqual([
      ["aws", "s3", "ls", TARGET],
      ["aws", "s3", "cp", "/out/alien-data-3-trained", TARGET, "--recursive",
        "--content-type", "application/json", "--cache-control", "max-age=600"],
    ]);
  });

  it("refuses to replace a version that already exists, without copying", () => {
    const { calls, run } = fakeRunner({ status: 0, stdout: "                           PRE shap/\n", stderr: "" });
    expect(() => uploadDataset("/out", "v2", run)).toThrow(`${TARGET} already exists`);
    expect(calls).toHaveLength(1);
  });

  it("stops, without copying, when the check for an existing version fails", () => {
    const { calls, run } = fakeRunner({ status: 255, stdout: "", stderr: "Unable to locate credentials" });
    expect(() => uploadDataset("/out", "v2", run)).toThrow("Unable to locate credentials");
    expect(calls).toHaveLength(1);
  });

  it("stops when the check exits 1 with an error, rather than taking it for an empty listing", () => {
    const { calls, run } = fakeRunner({ status: 1, stdout: "", stderr: "An error occurred (AccessDenied)" });
    expect(() => uploadDataset("/out", "v2", run)).toThrow(`could not check ${TARGET}: An error occurred`);
    expect(calls).toHaveLength(1);
  });

  it("reports a failed copy, and how to remove what it left so the version can be retried", () => {
    const { run } = fakeRunner(NOTHING_THERE, { status: 1, stdout: "", stderr: "Access Denied" });
    expect(() => uploadDataset("/out", "v2", run)).toThrow(`upload to ${TARGET} failed: Access Denied`);
    expect(() => uploadDataset("/out", "v2", run)).toThrow(`aws s3 rm --recursive ${TARGET}`);
  });

  it.each(["", "2", "v0", "v1.1", "v2/../v1", "latest"])("rejects the version %p before calling aws", version => {
    const { calls, run } = fakeRunner(NOTHING_THERE);
    expect(() => uploadDataset("/out", version, run)).toThrow("must look like v1, v2");
    expect(calls).toHaveLength(0);
  });
});

describe("checkVersionIsNew", () => {
  it("lists the version without copying, and refuses one that exists", () => {
    const empty = fakeRunner(NOTHING_THERE);
    checkVersionIsNew("v2", empty.run);
    expect(empty.calls).toEqual([["aws", "s3", "ls", TARGET]]);
    const taken = fakeRunner({ status: 0, stdout: "                           PRE shap/\n", stderr: "" });
    expect(() => checkVersionIsNew("v2", taken.run)).toThrow(`${TARGET} already exists`);
  });
});

describe("uploadVersionFromArgs", () => {
  it("is undefined without arguments, and the version after --upload", () => {
    expect(uploadVersionFromArgs([])).toBeUndefined();
    expect(uploadVersionFromArgs(["--upload", "v2"])).toBe("v2");
  });

  it.each([["--upload"], ["--upload=v2"], ["--uplaod", "v2"], ["--upload", "v2", "--force"], ["v2"]])(
    "rejects %p", (...args) => {
      expect(() => uploadVersionFromArgs(args)).toThrow("the only option is --upload <version>");
    },
  );

  it("rejects a malformed version", () => {
    expect(() => uploadVersionFromArgs(["--upload", "2"])).toThrow("must look like v1, v2");
  });
});

describe("versionUrl", () => {
  it("is the version's folder under the trained dataset's prefix", () => {
    expect(versionUrl("v1")).toBe("https://models-resources.s3.amazonaws.com/neural-pathways/data/alien-3-trained/v1/");
  });
});
