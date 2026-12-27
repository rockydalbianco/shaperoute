import session from "@shaperoute/shared-types/fixtures/session.json";

import {
  LIVE_ENDS_FILE,
  liveEndNotHeard,
  liveMade,
  livesToEnd,
  reopenLiveEnds,
} from "../liveShare/liveEnds";
import { forgetPhoneDataOf } from "./phoneOwners";

// The end of a live that the server did not hear (TASK-592 part G1-8): it
// goes with its account's data, and another account's stays.

jest.mock("expo-secure-store", () =>
  jest.requireActual<typeof import("./testing")>("./testing").memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const ME = session.user.id;
const OTHER = ME + 1;

test("the end of a live goes with its account's data, nobody else's", () => {
  files.clear();
  reopenLiveEnds();
  expect(LIVE_ENDS_FILE).toBe("live-ends.json");
  for (const [owner, id] of [
    [ME, "mine"],
    [OTHER, "theirs"],
  ] as const) {
    liveMade(owner, id, "track");
    liveEndNotHeard(id);
  }
  forgetPhoneDataOf(ME);
  expect(livesToEnd(ME)).toEqual([]);
  expect(livesToEnd(OTHER).map((live) => live.id)).toEqual(["theirs"]);
});
