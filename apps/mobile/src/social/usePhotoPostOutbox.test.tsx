/**
 * The posts of photos only, from the screens (TASK-312 part C2, TASK-569):
 * a post deleted while its round is on its way is deleted on the API in
 * the same go, without waiting for the app to come back to the front.
 */
import myPhotoPost from "@shaperoute/shared-types/fixtures/my-photo-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { FollowsContext, type FollowsDoor } from "./followsDoor";
import { loadPhotoPostOutbox } from "./photoPostOutbox";
import { onPhotoPostsSent, usePhotoPostOutbox } from "./usePhotoPostOutbox";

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
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const API = "http://api";
const KEY = "p1a2b3c4d5e6f708";
const CHOICE = {
  title: "Lake morning",
  description: null,
  visibility: "everyone" as const,
  tags: [],
};

const door = {
  apiUrl: API,
  account: {
    state: { status: "signedIn", session: session as Session },
    sessionEnded: jest.fn(),
  },
  openProfile: jest.fn(),
} as unknown as FollowsDoor;

function wrapper({ children }: { children: ReactNode }) {
  return <FollowsContext.Provider value={door}>{children}</FollowsContext.Provider>;
}

beforeEach(() => {
  files.clear();
});

test("a post deleted while it goes up is deleted on the API in the same go", async () => {
  const calls: string[] = [];
  let release: () => void = () => {};
  let reached: () => void = () => {};
  const postOnItsWay = new Promise<void>((resolve) => {
    reached = resolve;
  });
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    calls.push(`${method} ${url.slice(API.length)}`);
    if (method === "DELETE") {
      return new Response(null, { status: 204 });
    }
    reached();
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    return Response.json(myPhotoPost);
  }) as unknown as typeof fetch;
  const heard = jest.fn();
  const stop = onPhotoPostsSent(heard);

  const { result } = await renderHook(() => usePhotoPostOutbox(fetchFn), { wrapper });
  await act(async () => {});
  await act(async () => {
    result.current.save({
      key: KEY,
      choice: CHOICE,
      added: [],
      removed: [],
      order: null,
    });
  });
  await postOnItsWay;
  await act(async () => {
    result.current.remove(KEY);
  });
  release();
  await waitFor(() =>
    expect(calls).toEqual([
      `PUT /me/photo-posts/${KEY}`,
      `DELETE /me/photo-posts/${KEY}`,
    ]),
  );
  expect(loadPhotoPostOutbox()).toEqual([]);
  expect(heard).toHaveBeenCalled();
  stop();
});
