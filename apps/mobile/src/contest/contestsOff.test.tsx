/**
 * Contests off, as the app ships them (TASK-578, `contestsOn.ts`): the phone
 * reads no contest it kept and asks the API for none, so nothing of a
 * contest is on the screen; a notification opens no page and has no line in
 * the bell; «Winner» is on no profile. The switch is the real one here: the
 * tests of the contest itself turn it on.
 */
import open from "@shaperoute/shared-types/fixtures/contest.json";
import type { Contest } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";

import { BadgeRow } from "../profile/BadgeRow";
import { askedContest, openContestPage } from "./contestDoor";
import {
  askContestOnce,
  enteredIn,
  keepContest,
  keptContest,
  loadContest,
  refreshContest,
  winnerDrawingId,
} from "./contestKept";
import { withoutContestLines } from "./contestLines";
import { CONTESTS_ON } from "./contestsOn";
import { WinnerBadge } from "./WinnerBadge";

// The phone's documents folder, in memory: the contest kept.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

const OPEN = open as Contest;

test("the switch ships off", () => {
  expect(CONTESTS_ON).toBe(false);
});

test("a contest kept on the phone is not read: no card, no row, no switch", () => {
  keepContest({ account: "me", contest: OPEN });
  // It is on the phone, from an app of before…
  expect(loadContest()).not.toBeNull();
  // …and the app knows of none: what every screen reads.
  expect(keptContest()).toBeNull();
  expect(winnerDrawingId(keptContest())).toBeNull();
  expect(enteredIn(keptContest(), "me")).toEqual([]);
});

test("the API is asked for no contest", async () => {
  const fetchFn = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>(
    async () => Response.json(OPEN),
  );
  await refreshContest("http://api", "token", "me", { fetchFn });
  await askContestOnce("http://api", "token", "me", { fetchFn });
  expect(fetchFn).not.toHaveBeenCalled();
  expect(keptContest()).toBeNull();
});

test("a notification of a contest opens no page", () => {
  openContestPage(OPEN.id);
  expect(askedContest()).toBeNull();
});

test("the bell has no line of a contest", () => {
  const lines = [
    { id: 4, kind: "contest_open" },
    { id: 3, kind: "reaction" },
    { id: 2, kind: "contest_won" },
    { id: 1, kind: "challenge_done" },
  ];
  expect(withoutContestLines(lines).map((line) => line.id)).toEqual([3, 1]);
});

test("«Winner» is on no profile and on no drawing", async () => {
  await render(<WinnerBadge />);
  expect(screen.queryByTestId("winner-badge")).toBeNull();
  await render(<WinnerBadge band />);
  expect(screen.queryByTestId("winner-band")).toBeNull();
});

test("a profile that won shows its other badges alone, or no row", async () => {
  const { rerender } = await render(<BadgeRow winner badges={["first_drawing"]} />);
  expect(screen.getByTestId("badge-row")).toHaveTextContent("✏️First drawing");
  await rerender(<BadgeRow winner badges={[]} />);
  expect(screen.queryByTestId("badge-row")).toBeNull();
});
