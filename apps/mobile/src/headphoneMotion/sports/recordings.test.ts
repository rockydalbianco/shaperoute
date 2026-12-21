/// <reference types="node" />

import { existsSync, readdirSync, readFileSync } from "fs";
import { join } from "path";

import { parseMotionCsv } from "./csvSamples";
import { reportLines, sportReport } from "./report";

/**
 * The real recordings of the trial (TASK-627), when there are any: each
 * CSV in `__recordings__/` beside this file, and in the folder
 * MUW_RECORDINGS_DIR names (the big ones stay out of the repository), is
 * read and its report printed, to set the thresholds beside what was
 * really done. With no recording it does nothing: the folders are empty
 * until the user has tried the build and said which files may be kept.
 */
const FOLDERS = [
  join(__dirname, "__recordings__"),
  process.env.MUW_RECORDINGS_DIR,
].filter((folder): folder is string => folder !== undefined && folder !== "");

const FILES = FOLDERS.filter((folder) => existsSync(folder)).flatMap((folder) =>
  readdirSync(folder)
    .filter((name) => name.endsWith(".csv"))
    .sort()
    .map((name) => join(folder, name)),
);

test("every recording reads, and its report is printed", () => {
  for (const path of FILES) {
    const parsed = parseMotionCsv(readFileSync(path, "utf8"));
    expect(parsed.samples.length).toBeGreaterThan(0);
    const lines = reportLines(sportReport(parsed.samples));
    process.stdout.write(
      [`\n${path} (${parsed.skipped} lines skipped)`, ...lines, ""].join("\n"),
    );
  }
  expect(FILES.length).toBeGreaterThanOrEqual(0);
});
