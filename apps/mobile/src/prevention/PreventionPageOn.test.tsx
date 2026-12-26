import request from "@shaperoute/shared-types/fixtures/prevention-post-request.json";
import type { PreventionPostRequest } from "@shaperoute/shared-types";
import { act, render } from "@testing-library/react-native";

import { answers } from "../account/testing";
import { keepPreventionPost, loadPreventionPosts } from "../api/preventionPosts";
import { PreventionPage } from "./PreventionPage";

// TASK-634 part D: with the section on, a post left on the phone goes up
// when the page opens with somebody signed in.

jest.mock("./preventionOn", () => ({ PREVENTION_ON: true }));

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

test("on: the post waiting goes up by its key and leaves the phone", async () => {
  keepPreventionPost(7, "pv4n8s2k7d1q", REQUEST, 1000);
  const fetchFn = answers({
    status: 200,
    body: {
      key: "pv4n8s2k7d1q",
      id: "3b7e9a14-6c2d-4f58-9e01-7a5d2c8b4f63",
      description: null,
      visibility: "followers",
      published_at: "2026-12-22T18:30:00Z",
      prevention: REQUEST.prevention,
    },
  });
  await render(
    <PreventionPage onClose={() => {}} fetchFn={fetchFn as unknown as typeof fetch} />,
  );
  await act(async () => {});
  expect(fetchFn).toHaveBeenCalledTimes(1);
  const [url, init] = fetchFn.mock.calls[0];
  expect(String(url)).toBe("http://api/me/prevention-posts/pv4n8s2k7d1q");
  expect(init?.method).toBe("PUT");
  expect(loadPreventionPosts()).toEqual([]);
});
