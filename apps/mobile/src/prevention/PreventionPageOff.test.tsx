import request from "@shaperoute/shared-types/fixtures/prevention-post-request.json";
import type { PreventionPostRequest } from "@shaperoute/shared-types";
import { act, render } from "@testing-library/react-native";

import { answers } from "../account/testing";
import { keepPreventionPost, loadPreventionPosts } from "../api/preventionPosts";
import { PreventionPage } from "./PreventionPage";

// TASK-634 part D: while the section is off the page asks the API nothing,
// even with a post left on the phone and somebody signed in.

jest.mock("./preventionOn", () => ({ PREVENTION_ON: false }));
jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../social/followsDoor", () => ({
  useFollowsDoor: () => ({
    apiUrl: "http://api",
    account: {
      state: { status: "signedIn", session: { token: "the-token", user: { id: 7 } } },
      sessionEnded: () => {},
    },
    openProfile: () => {},
  }),
}));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const REQUEST = request as PreventionPostRequest;

beforeEach(() => {
  files.clear();
});

test("off: the page opens and no request leaves the phone", async () => {
  keepPreventionPost(7, "pv4n8s2k7d1q", REQUEST, 1000);
  const fetchFn = answers();
  await render(
    <PreventionPage onClose={() => {}} fetchFn={fetchFn as unknown as typeof fetch} />,
  );
  await act(async () => {});
  expect(fetchFn).not.toHaveBeenCalled();
  expect(loadPreventionPosts()).toHaveLength(1);
});
