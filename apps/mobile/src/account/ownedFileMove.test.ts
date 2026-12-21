import { BODY_FILE, loadBody, saveBody } from "../body/bodyProfile";
import { ownedFile, setCurrentOwner } from "./currentOwner";

// A file of the phone from before TASK-507, or written with nobody signed
// in, goes to the first account that reads it (TASK-566 part F, the user's
// «Sì, fallo»). The move may be cut short at any point (the app killed, the
// disk full): the data is never lost, the move ends at the next read, and
// another account never gets it once the first one has.

type Cut = "none" | "create" | "write" | "short" | "delete" | "move";

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  // `moves`: whether this phone moves files (a stand-in without moveSync
  // writes and deletes). `cut`: where the next move stops.
  const state: { moves: boolean; cut: string } = { moves: true, cut: "none" };
  const stop = (): never => {
    throw new Error("cut short");
  };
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
      if (state.cut === "create") {
        stop();
      }
    }
    write(text: string): void {
      if (state.cut === "write") {
        files.set(this.uri, text.slice(0, Math.floor(text.length / 2)));
        stop();
      }
      // A write the phone says it did, but cut short on disk.
      files.set(this.uri, state.cut === "short" ? text.slice(0, 3) : text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      if (state.cut === "delete") {
        stop();
      }
      files.delete(this.uri);
    }
    get moveSync(): ((to: File, options: { overwrite: boolean }) => void) | undefined {
      if (!state.moves) {
        return undefined;
      }
      return (to: File) => {
        if (state.cut === "move") {
          stop();
        }
        files.set(to.uri, files.get(this.uri) ?? "");
        files.delete(this.uri);
        this.uri = to.uri;
      };
    }
  }
  return { File, files, state, Paths: { document: { uri: "file:///documents/" } } };
});

const { files, state } = jest.requireMock<{
  files: Map<string, string>;
  state: { moves: boolean; cut: Cut };
}>("expo-file-system");
const doc = (name: string) => `file:///documents/${name}`;

const YEAR = 2026;
const MINE = { sex: "female", weightKg: 58, heightCm: 166, birthYear: 1990 };
const LATER = { sex: "female", weightKg: 61, heightCm: 166, birthYear: 1990 };
const TEXT = JSON.stringify(MINE);

beforeEach(() => {
  files.clear();
  state.moves = true;
  state.cut = "none";
  setCurrentOwner(null);
});

describe.each([
  ["a phone that moves files", true],
  ["a phone that writes and deletes", false],
])("on %s", (_name, moves) => {
  beforeEach(() => {
    state.moves = moves;
  });

  test("the file goes whole to the first account, and the next sees none", () => {
    files.set(doc(BODY_FILE), TEXT);
    files.set(doc(`${BODY_FILE}.copy`), TEXT);
    setCurrentOwner(7);
    expect(loadBody(YEAR)).toMatchObject({ weightKg: 58 });
    expect([...files.keys()].sort()).toEqual([
      doc("body.7.json"),
      doc("body.json.7.copy"),
    ]);
    expect(files.get(doc("body.7.json"))).toBe(TEXT);
    setCurrentOwner(8);
    expect(loadBody(YEAR).weightKg).toBeNull();
  });

  test("with nothing on the phone from before, nothing moves", () => {
    setCurrentOwner(7);
    expect(ownedFile(BODY_FILE).uri).toBe(doc("body.7.json"));
    expect(files.size).toBe(0);
  });
});

test.each<[Cut]>([["create"], ["write"], ["short"], ["delete"]])(
  "a move by writing, cut short at %s, loses nothing and ends at the next read",
  (cut) => {
    state.moves = false;
    files.set(doc(BODY_FILE), TEXT);
    // Cut before signing in: the stores read as the account signs in.
    state.cut = cut;
    setCurrentOwner(7);
    expect(() => ownedFile(BODY_FILE)).not.toThrow();
    // The plain file is still whole: deleted only once the account's was
    // read back whole.
    expect(files.get(doc(BODY_FILE))).toBe(TEXT);
    state.cut = "none";
    expect(loadBody(YEAR)).toMatchObject({ weightKg: 58 });
    expect(files.has(doc(BODY_FILE))).toBe(false);
    expect(files.get(doc("body.7.json"))).toBe(TEXT);
    setCurrentOwner(8);
    expect(loadBody(YEAR).weightKg).toBeNull();
  },
);

test("a move the phone refuses leaves the plain file whole, and ends at the next read", () => {
  files.set(doc(BODY_FILE), TEXT);
  state.cut = "move";
  setCurrentOwner(7);
  expect(() => ownedFile(BODY_FILE)).not.toThrow();
  expect(files.get(doc(BODY_FILE))).toBe(TEXT);
  expect(files.has(doc("body.7.json"))).toBe(false);
  state.cut = "none";
  expect(loadBody(YEAR)).toMatchObject({ weightKg: 58 });
  expect(files.has(doc(BODY_FILE))).toBe(false);
});

test("an account's file left empty or cut short takes the plain file, whole", () => {
  for (const left of ["", TEXT.slice(0, 9)]) {
    files.clear();
    files.set(doc(BODY_FILE), TEXT);
    files.set(doc("body.7.json"), left);
    setCurrentOwner(7);
    expect(loadBody(YEAR)).toMatchObject({ weightKg: 58 });
    expect(files.has(doc(BODY_FILE))).toBe(false);
    expect(files.get(doc("body.7.json"))).toBe(TEXT);
    setCurrentOwner(null);
  }
});

test("the account's own file, whole, stays: a plain one written later waits", () => {
  files.set(doc("body.7.json"), JSON.stringify(LATER));
  files.set(doc(BODY_FILE), TEXT);
  setCurrentOwner(7);
  expect(loadBody(YEAR)).toMatchObject({ weightKg: 61 });
  expect(files.get(doc(BODY_FILE))).toBe(TEXT);
});

test("a save of the account cut short keeps its copy, not the plain file", () => {
  // The account saved LATER: the copy was written, the file cut short.
  files.set(doc("body.json.7.copy"), JSON.stringify(LATER));
  files.set(doc("body.7.json"), "");
  files.set(doc(BODY_FILE), TEXT);
  setCurrentOwner(7);
  expect(loadBody(YEAR)).toMatchObject({ weightKg: 61 });
  expect(files.get(doc(BODY_FILE))).toBe(TEXT);
});

test("a plain file cut short does not take the place of the account's", () => {
  files.set(doc("body.7.json"), "");
  files.set(doc(BODY_FILE), TEXT.slice(0, 9));
  setCurrentOwner(7);
  ownedFile(BODY_FILE);
  expect(files.get(doc("body.7.json"))).toBe("");
  expect(files.get(doc(BODY_FILE))).toBe(TEXT.slice(0, 9));
});

test("with nobody signed in the plain file is read and written as it is", () => {
  files.set(doc(BODY_FILE), TEXT);
  expect(ownedFile(BODY_FILE).uri).toBe(doc(BODY_FILE));
  expect(files.get(doc(BODY_FILE))).toBe(TEXT);
});

test("what one account saves after the move never reaches another", () => {
  files.set(doc(BODY_FILE), TEXT);
  files.set(doc(`${BODY_FILE}.copy`), TEXT);
  setCurrentOwner(7);
  saveBody({ ...LATER, sex: "female" } as Parameters<typeof saveBody>[0]);
  setCurrentOwner(8);
  expect(loadBody(YEAR).weightKg).toBeNull();
  setCurrentOwner(7);
  expect(loadBody(YEAR)).toMatchObject({ weightKg: 61 });
});
