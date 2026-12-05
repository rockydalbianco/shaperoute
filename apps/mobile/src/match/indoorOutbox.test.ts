import run from "@shaperoute/shared-types/fixtures/indoor-match.json";
import match from "@shaperoute/shared-types/fixtures/match.json";
import type { IndoorMatchRequest, MatchRequest } from "@shaperoute/shared-types";

import { setCurrentOwner } from "../account/currentOwner";
import {
  indoorToSend,
  type IndoorWaiting,
  keepIndoorWaiting,
  loadIndoorOutbox,
  MAX_INDOOR_WAITING,
  refuseIndoorWaiting,
  runOfIndoorSent,
  stopIndoorWaiting,
} from "./indoorOutbox";

// The matches indoors waiting for the API, each with its run and its
// match, in a file of the account (TASK-552 part B6b).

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
    move(to: { uri: string }): void {
      files.set(to.uri, files.get(this.uri) ?? "");
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

function waiting(key: string): IndoorWaiting {
  return { key, run: run as IndoorMatchRequest, match: match as MatchRequest };
}

beforeEach(() => {
  files.clear();
  setCurrentOwner(7);
});

test("kept once, the oldest first", () => {
  expect(keepIndoorWaiting(waiting("a"))).toBe("kept");
  expect(keepIndoorWaiting(waiting("b"))).toBe("kept");
  expect(keepIndoorWaiting(waiting("a"))).toBe("kept");
  expect(indoorToSend().map((item) => item.key)).toEqual(["a", "b"]);
});

test("the run sent first, then the match, then out", () => {
  keepIndoorWaiting(waiting("a"));
  runOfIndoorSent("a");
  expect(indoorToSend()[0].runSent).toBe(true);
  stopIndoorWaiting("a");
  expect(loadIndoorOutbox()).toEqual([]);
});

test("one the API refuses stays, and is not sent again", () => {
  keepIndoorWaiting(waiting("a"));
  refuseIndoorWaiting("a", { code: "invalid_request", message: "Too fast." });
  expect(indoorToSend()).toEqual([]);
  expect(loadIndoorOutbox()[0].refused?.code).toBe("invalid_request");
});

test("a phone holds a few of an account, then says it is full", () => {
  for (let i = 0; i < MAX_INDOOR_WAITING; i += 1) {
    expect(keepIndoorWaiting(waiting(`k${i}`))).toBe("kept");
  }
  expect(keepIndoorWaiting(waiting("one more"))).toBe("full");
});

test("each account has its own", () => {
  keepIndoorWaiting(waiting("a"));
  setCurrentOwner(8);
  expect(indoorToSend()).toEqual([]);
  setCurrentOwner(7);
  expect(indoorToSend()).toHaveLength(1);
});

test("an item that does not read is left out", () => {
  keepIndoorWaiting(waiting("a"));
  const file = [...files.keys()].find((uri) => uri.includes("indoor-outbox.7.json"));
  const list = JSON.parse(files.get(file as string) as string) as unknown[];
  files.set(file as string, JSON.stringify([...list, { key: "b", run: {} }]));
  expect(loadIndoorOutbox().map((item) => item.key)).toEqual(["a"]);
});
