import { spawnSync } from "child_process";

/** Where versions of the trained dataset live. The app's dataset config points at one of them. */
const BUCKET = "models-resources";
const PREFIX = "neural-pathways/data/alien-3-trained";

/** The same cache lifetime as the Yelp data in the same bucket. */
const CACHE_CONTROL = "max-age=600";

export interface CommandResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

export type CommandRunner = (command: string, args: string[]) => CommandResult;

export const runCommand: CommandRunner = (command, args) => {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.error) throw result.error;
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

/** The URL the app reads a version from, for the trained dataset's `baseUrl`. */
export function versionUrl(version: string): string {
  return `https://${BUCKET}.s3.amazonaws.com/${PREFIX}/${version}/`;
}

/**
 * Uploads the dataset in `dir` to S3 as `version` with the AWS CLI and its current login, and returns
 * the URL to read it from. A version is never overwritten: deployed releases and branch builds keep
 * reading the version they were built with, so a regenerated dataset goes to a new version.
 */
export function uploadDataset(dir: string, version: string, run: CommandRunner = runCommand): string {
  if (!/^v[1-9]\d*$/.test(version)) {
    throw new Error(`upload version "${version}" must look like v1, v2, ...`);
  }
  const target = `s3://${BUCKET}/${PREFIX}/${version}/`;

  // `aws s3 ls` exits 1 with no output when nothing matches, and reports real failures on stderr.
  const listing = run("aws", ["s3", "ls", target]);
  if (listing.status === 0 && listing.stdout.trim() !== "") {
    throw new Error(`${target} already exists. Upload to a new version instead of replacing one the app may read.`);
  }
  if (listing.status !== 0 && (listing.status !== 1 || listing.stderr.trim() !== "")) {
    throw new Error(`could not check ${target}: ${listing.stderr.trim() || `aws exited ${listing.status}`}`);
  }

  const copy = run("aws", [
    "s3", "cp", dir, target, "--recursive",
    "--content-type", "application/json", "--cache-control", CACHE_CONTROL,
  ]);
  if (copy.status !== 0) {
    throw new Error(`upload to ${target} failed: ${copy.stderr.trim() || `aws exited ${copy.status}`}`);
  }
  return versionUrl(version);
}
