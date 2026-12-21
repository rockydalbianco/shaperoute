/**
 * The notice before the first outing on the water on this phone (TASK-533
 * part B): the user's words, once for the four sports, never again once
 * read.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { KeptList } from "../storage/keptList";
import {
  OUT_NOTICE,
  OUT_NOTICE_FILE,
  OUT_NOTICE_TITLE,
  resetOutNotice,
  showOutNotice,
} from "./outNotice";

function memory(): KeptList<string> & { list: string[] } {
  const kept = {
    list: [] as string[],
    load: () => [...kept.list],
    save: (list: string[]) => {
      kept.list = [...list];
      return true;
    },
  };
  return kept;
}

afterEach(() => resetOutNotice());

test("the words are the ones the user approved", () => {
  const task = readFileSync(
    join(__dirname, "..", "..", "..", "..", "docs", "tasks", "TASK-533.md"),
    "utf8",
  );
  expect(OUT_NOTICE_TITLE).toBe("Before you go out");
  expect(task).toContain(`| ${OUT_NOTICE_TITLE} |`);
  expect(task).toContain(`| ${OUT_NOTICE} |`);
});

test("one file for the four sports, not the climb's", () => {
  expect(OUT_NOTICE_FILE).toBe("out-notice.json");
});

test("shown once; once read, never again on this phone", () => {
  const kept = memory();
  const show = jest.fn();
  expect(showOutNotice(show, kept)).toBe(true);
  expect(show).toHaveBeenCalledWith(OUT_NOTICE_TITLE, OUT_NOTICE, expect.any(Function));
  // Not read yet: the next outing shows it again.
  expect(showOutNotice(show, kept)).toBe(true);
  show.mock.calls[1][2]();
  expect(kept.list).toEqual(["read"]);
  // Read under sail, it is read on a board too: the notice is one.
  expect(showOutNotice(show, kept)).toBe(false);
  // After a restart, the phone remembers.
  resetOutNotice();
  expect(showOutNotice(show, kept)).toBe(false);
  expect(show).toHaveBeenCalledTimes(2);
});

test("read in this app run, it stays read even when the phone refuses to keep it", () => {
  const refusing: KeptList<string> = { load: () => [], save: () => false };
  const show = jest.fn((_title: string, _message: string, onRead: () => void) =>
    onRead(),
  );
  expect(showOutNotice(show, refusing)).toBe(true);
  expect(showOutNotice(show, refusing)).toBe(false);
});
