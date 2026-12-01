import {
  forgetMapPictures,
  keepMapPicture,
  MAP_PICTURES_FOLDER,
  MAX_BYTES,
  MAX_IN_MEMORY,
  MAX_PICTURES,
  mapPictureOf,
  onMapPicturesForgotten,
  reopenMapPictures,
  touchMapPicture,
} from "./mapPictureFiles";

// The app's cache, in memory: files by address, with the encoding written.
jest.mock("expo-file-system", () => {
  const files = new Map<string, { text: string; encoding: string }>();
  const state = { full: false };
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      if (state.full) {
        throw new Error("No space left on device");
      }
      files.set(this.uri, { text: "", encoding: "utf8" });
    }
    write(text: string, options?: { encoding?: string }): void {
      files.set(this.uri, { text, encoding: options?.encoding ?? "utf8" });
    }
    textSync(): string {
      return files.get(this.uri)?.text ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  class Directory {
    uri: string;
    constructor(parent: { uri: string }, name: string) {
      this.uri = `${parent.uri}${name}/`;
    }
    get exists(): boolean {
      return [...files.keys()].some((uri) => uri.startsWith(this.uri));
    }
    create(): void {}
    delete(): void {
      [...files.keys()]
        .filter((uri) => uri.startsWith(this.uri))
        .forEach((uri) => files.delete(uri));
    }
  }
  return { File, Directory, files, state, Paths: { cache: { uri: "file:///cache/" } } };
});

const { files, state } = jest.requireMock<{
  files: Map<string, { text: string; encoding: string }>;
  state: { full: boolean };
}>("expo-file-system");
const FOLDER = `file:///cache/${MAP_PICTURES_FOLDER}/`;

/** A picture as the map page gives it, `size` characters of base64. */
function picture(size = 8): string {
  return `data:image/jpeg;base64,${"A".repeat(size)}`;
}

function pictures(): string[] {
  return [...files.keys()].filter((uri) => uri.endsWith(".jpg"));
}

beforeEach(() => {
  files.clear();
  state.full = false;
  reopenMapPictures();
});

test("a picture is a JPEG file in the cache, shown by its address", () => {
  expect(mapPictureOf("a")).toBeNull();
  keepMapPicture("a", picture());
  const shown = mapPictureOf("a");
  expect(shown).toMatch(new RegExp(`^${FOLDER}\\d+\\.jpg$`));
  // The bytes, not the address: written from base64.
  expect(files.get(shown!)).toEqual({ text: "AAAAAAAA", encoding: "base64" });
});

test("the app opened again has the pictures taken before", () => {
  keepMapPicture("a", picture());
  const shown = mapPictureOf("a");
  reopenMapPictures();
  expect(mapPictureOf("a")).toBe(shown);
  expect(mapPictureOf("b")).toBeNull();
});

test("a picture the phone has emptied from its cache is taken again", () => {
  keepMapPicture("a", picture());
  files.delete(mapPictureOf("a")!);
  reopenMapPictures();
  expect(mapPictureOf("a")).toBeNull();
});

test("a picture taken again is another file, and the old one goes", () => {
  keepMapPicture("a", picture());
  const before = mapPictureOf("a");
  keepMapPicture("a", picture());
  expect(mapPictureOf("a")).not.toBe(before);
  expect(pictures()).toHaveLength(1);
});

test("past the number of pictures, the least used go", () => {
  for (let n = 0; n < MAX_PICTURES; n += 1) {
    keepMapPicture(`p${n}`, picture());
  }
  // The first is on screen again: the second is now the least used.
  touchMapPicture("p0");
  keepMapPicture("new", picture());
  expect(pictures()).toHaveLength(MAX_PICTURES);
  expect(mapPictureOf("p0")).not.toBeNull();
  expect(mapPictureOf("p1")).toBeNull();
  expect(mapPictureOf("new")).not.toBeNull();
  // The same after the app opens again: the order is in the index.
  reopenMapPictures();
  expect(mapPictureOf("p1")).toBeNull();
  expect(mapPictureOf("p0")).not.toBeNull();
});

test("past the bytes, the least used go", () => {
  // Three pictures of a third of the limit each, in base64 (4 characters
  // for 3 bytes): the third one pushes the first out.
  const third = Math.ceil(MAX_BYTES / 3 / 3) * 4;
  keepMapPicture("a", picture(third));
  keepMapPicture("b", picture(third));
  keepMapPicture("c", picture(third));
  expect(mapPictureOf("a")).toBeNull();
  expect(mapPictureOf("b")).not.toBeNull();
  expect(mapPictureOf("c")).not.toBeNull();
});

test("a phone that will not write keeps a few pictures in memory", () => {
  state.full = true;
  for (let n = 0; n <= MAX_IN_MEMORY; n += 1) {
    keepMapPicture(`p${n}`, picture());
  }
  expect(mapPictureOf(`p${MAX_IN_MEMORY}`)).toBe(picture());
  // One past the limit: the least used went.
  expect(mapPictureOf("p0")).toBeNull();
  expect(pictures()).toHaveLength(0);
});

test("letting go of the pictures empties the folder and says so", () => {
  const told = jest.fn();
  const stop = onMapPicturesForgotten(told);
  keepMapPicture("a", picture());
  forgetMapPictures();
  expect(mapPictureOf("a")).toBeNull();
  expect([...files.keys()].filter((uri) => uri.startsWith(FOLDER))).toEqual([]);
  expect(told).toHaveBeenCalledTimes(1);
  stop();
  forgetMapPictures();
  expect(told).toHaveBeenCalledTimes(1);
});
