import {
  CACHE_ROOT,
  DOCUMENT_ROOT,
  type FileChange,
  folderUri,
  inFolder,
  memoryFiles,
  nameOf,
  plainUri,
} from "./memoryFiles";

const NOTE = inFolder(DOCUMENT_ROOT, "note.json");

describe("memoryFiles", () => {
  it("has the two roots, empty, from the start", () => {
    const files = memoryFiles();
    expect(files.exists(DOCUMENT_ROOT)).toBe(true);
    expect(files.exists(CACHE_ROOT)).toBe(true);
    expect(files.list(DOCUMENT_ROOT)).toEqual([]);
    expect(files.entries()).toEqual([]);
  });

  it("reads back at once what was written, as text and as bytes", () => {
    const files = memoryFiles();
    expect(files.exists(NOTE)).toBe(false);
    files.write(NOTE, '{"città":"Trento"}');
    expect(files.exists(NOTE)).toBe(true);
    expect(files.text(NOTE)).toBe('{"città":"Trento"}');
    // «à» is two bytes: the size is the file's, not the text's length.
    expect(files.size(NOTE)).toBe(19);
    expect(files.bytes(NOTE)).toEqual(new TextEncoder().encode('{"città":"Trento"}'));
  });

  it("throws on reading a file that is not there, and sizes it as nothing", () => {
    const files = memoryFiles();
    expect(() => files.text(NOTE)).toThrow("No such file");
    expect(() => files.bytes(NOTE)).toThrow("No such file");
    expect(files.size(NOTE)).toBe(0);
  });

  it("creates an empty file, and refuses to empty one without overwrite", () => {
    const files = memoryFiles();
    files.create(NOTE);
    expect(files.text(NOTE)).toBe("");
    files.write(NOTE, "kept");
    expect(() => files.create(NOTE)).toThrow("already exists");
    expect(files.text(NOTE)).toBe("kept");
    files.create(NOTE, { overwrite: true });
    expect(files.text(NOTE)).toBe("");
  });

  it("gives and takes copies of the bytes", () => {
    const given = new Uint8Array([1, 2, 3]);
    const files = memoryFiles();
    files.write(NOTE, given);
    given[0] = 9;
    const read = files.bytes(NOTE);
    read[1] = 9;
    expect(files.bytes(NOTE)).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("starts from the files a store kept, without sharing their bytes", () => {
    const kept = new Uint8Array([7]);
    const files = memoryFiles([[NOTE, kept]]);
    kept[0] = 0;
    expect(files.bytes(NOTE)).toEqual(new Uint8Array([7]));
    expect(files.entries()).toEqual([[NOTE, new Uint8Array([7])]]);
  });

  it("removes a file, and throws when nothing is there", () => {
    const files = memoryFiles();
    files.write(NOTE, "x");
    files.remove(NOTE);
    expect(files.exists(NOTE)).toBe(false);
    expect(() => files.remove(NOTE)).toThrow("No such file");
  });

  it("knows a folder that was made, or that has something inside", () => {
    const files = memoryFiles();
    const zones = inFolder(DOCUMENT_ROOT, "zones");
    expect(files.exists(zones)).toBe(false);
    files.makeFolder(zones);
    expect(files.isFolder(zones)).toBe(true);
    expect(files.isFolder(folderUri(zones))).toBe(true);

    const photos = inFolder(DOCUMENT_ROOT, "photos");
    files.write(inFolder(photos, "a.jpg"), new Uint8Array([1]));
    expect(files.isFolder(photos)).toBe(true);
    expect(files.isFolder(inFolder(photos, "a.jpg"))).toBe(false);
  });

  it("lists the names right inside a folder, sorted, not what lies deeper", () => {
    const files = memoryFiles();
    files.write(inFolder(DOCUMENT_ROOT, "b.json"), "");
    files.write(inFolder(DOCUMENT_ROOT, "a.json"), "");
    files.write(inFolder(inFolder(DOCUMENT_ROOT, "zones"), "trento.bin"), "");
    files.makeFolder(inFolder(DOCUMENT_ROOT, "empty"));
    files.write(inFolder(CACHE_ROOT, "tile.png"), "");
    expect(files.list(DOCUMENT_ROOT)).toEqual(["a.json", "b.json", "empty", "zones"]);
    expect(files.list(inFolder(DOCUMENT_ROOT, "zones"))).toEqual(["trento.bin"]);
  });

  it("removes a folder with all that is inside, and never a root", () => {
    const files = memoryFiles();
    const zones = inFolder(DOCUMENT_ROOT, "zones");
    files.write(inFolder(zones, "trento.bin"), "1");
    files.makeFolder(inFolder(zones, "old"));
    files.write(NOTE, "stays");
    files.remove(zones);
    expect(files.exists(zones)).toBe(false);
    expect(files.text(NOTE)).toBe("stays");

    files.remove(DOCUMENT_ROOT);
    expect(files.exists(DOCUMENT_ROOT)).toBe(true);
    expect(files.list(DOCUMENT_ROOT)).toEqual([]);
  });

  it("moves and copies a file, writing over what is at the new place", () => {
    const files = memoryFiles();
    const copy = inFolder(DOCUMENT_ROOT, "note.json.copy");
    files.write(NOTE, "new");
    files.write(copy, "old");
    files.copy(NOTE, copy);
    expect(files.text(copy)).toBe("new");
    expect(files.text(NOTE)).toBe("new");

    const moved = inFolder(DOCUMENT_ROOT, "moved.json");
    files.move(NOTE, moved);
    expect(files.exists(NOTE)).toBe(false);
    expect(files.text(moved)).toBe("new");
    files.move(moved, moved);
    expect(files.text(moved)).toBe("new");
    expect(() => files.move(NOTE, moved)).toThrow("No such file");
  });

  it("tells every write and removal, in order, until asked to stop", () => {
    const files = memoryFiles();
    const told: FileChange[] = [];
    const stop = files.onChange((change) => told.push(change));
    files.write(NOTE, "a");
    files.move(NOTE, inFolder(DOCUMENT_ROOT, "b.json"));
    files.remove(inFolder(DOCUMENT_ROOT, "b.json"));
    stop();
    files.write(NOTE, "untold");
    expect(told).toEqual([
      { uri: NOTE, bytes: new Uint8Array([97]) },
      { uri: NOTE, bytes: null },
      { uri: inFolder(DOCUMENT_ROOT, "b.json"), bytes: new Uint8Array([97]) },
      { uri: inFolder(DOCUMENT_ROOT, "b.json"), bytes: null },
    ]);
  });

  it("keeps a write that a listener failed on, and tells the others", () => {
    const files = memoryFiles();
    const told: string[] = [];
    files.onChange(() => {
      throw new Error("store closed");
    });
    files.onChange((change) => told.push(change.uri));
    files.write(NOTE, "x");
    expect(files.text(NOTE)).toBe("x");
    expect(told).toEqual([NOTE]);
  });
});

describe("addresses", () => {
  it("ends a folder with one slash and joins a name to it", () => {
    expect(folderUri("file:///document/zones")).toBe("file:///document/zones/");
    expect(folderUri("file:///document/zones/")).toBe("file:///document/zones/");
    expect(inFolder("file:///document", "a.json")).toBe("file:///document/a.json");
    expect(inFolder(DOCUMENT_ROOT, "/a.json")).toBe("file:///document/a.json");
  });

  it("names a file and a folder by the last part of the address", () => {
    expect(nameOf("file:///document/zones/trento.bin")).toBe("trento.bin");
    expect(nameOf("file:///document/zones/")).toBe("zones");
    expect(nameOf("")).toBe("");
  });
});

describe("an address in its plain form", () => {
  it("drops doubled slashes, a slash at the end, and a «.» on the way", () => {
    expect(plainUri("file:///document//zones///a.json")).toBe(
      "file:///document/zones/a.json",
    );
    expect(plainUri("file:///document/a.json/")).toBe("file:///document/a.json");
    expect(plainUri("file:///document/./zones/./a.json")).toBe(
      "file:///document/zones/a.json",
    );
    expect(plainUri(NOTE)).toBe(NOTE);
  });

  it("takes a «..», and never climbs above the root", () => {
    expect(plainUri("file:///document/zones/../a.json")).toBe(
      "file:///document/a.json",
    );
    expect(plainUri("file:///../../a.json")).toBe("file:///a.json");
  });

  it("leaves what comes before the path as it is", () => {
    expect(plainUri("file:///")).toBe("file:///");
    expect(plainUri("file:////document")).toBe("file:///document");
    expect(plainUri("document/a.json")).toBe("document/a.json");
    expect(plainUri("")).toBe("");
  });

  it("is what the roots and the helpers already give", () => {
    expect(plainUri(DOCUMENT_ROOT)).toBe("file:///document");
    expect(folderUri(DOCUMENT_ROOT)).toBe(DOCUMENT_ROOT);
    expect(folderUri("file:///document//zones")).toBe("file:///document/zones/");
    expect(inFolder("file:///document//", "//zones//a.json")).toBe(
      "file:///document/zones/a.json",
    );
  });
});

describe("one file, however its address was written", () => {
  const ODD = "file:///document//./note.json/";

  it("is read, sized, written over and removed as the same file", () => {
    const files = memoryFiles();
    files.write(ODD, "one");
    expect(files.addresses()).toEqual([NOTE]);
    expect(files.text(NOTE)).toBe("one");
    expect(files.exists(ODD)).toBe(true);
    expect(files.size(ODD)).toBe(3);
    files.write(NOTE, "two");
    expect(files.text(ODD)).toBe("two");
    expect(() => files.create(ODD)).toThrow("already exists");
    files.remove(ODD);
    expect(files.exists(NOTE)).toBe(false);
  });

  it("is told to the store by its plain address", () => {
    const files = memoryFiles();
    const told: FileChange[] = [];
    files.onChange((change) => told.push(change));
    files.write(ODD, "one");
    files.copy(ODD, "file:///document/copy.json/");
    files.move("file:///document//copy.json", "file:///document/zones/../moved.json");
    expect(told.map((change) => change.uri)).toEqual([
      NOTE,
      "file:///document/copy.json",
      "file:///document/copy.json",
      "file:///document/moved.json",
    ]);
  });

  it("is one file when a store kept it under an odd address", () => {
    const files = memoryFiles([[ODD, new TextEncoder().encode("kept")]]);
    expect(files.text(NOTE)).toBe("kept");
    expect(files.addresses()).toEqual([NOTE]);
  });
});

describe("a change made elsewhere", () => {
  it("is taken into memory, and nobody is told", () => {
    const files = memoryFiles([[NOTE, new TextEncoder().encode("old")]]);
    const told: FileChange[] = [];
    files.onChange((change) => told.push(change));

    files.take({ uri: NOTE, bytes: new TextEncoder().encode("new") });
    expect(files.text(NOTE)).toBe("new");
    files.take({ uri: inFolder(DOCUMENT_ROOT, "b.json"), bytes: new Uint8Array(0) });
    expect(files.list(DOCUMENT_ROOT)).toEqual(["b.json", "note.json"]);
    files.take({ uri: NOTE, bytes: null });
    expect(files.exists(NOTE)).toBe(false);
    // Removing what is not there is nothing, not a throw.
    files.take({ uri: NOTE, bytes: null });
    expect(told).toEqual([]);
  });

  it("takes a copy of the bytes", () => {
    const files = memoryFiles();
    const given = new TextEncoder().encode("abc");
    files.take({ uri: NOTE, bytes: given });
    given[0] = 0;
    expect(files.text(NOTE)).toBe("abc");
  });

  it("all at once: memory becomes what is kept, nothing of before, nobody told", () => {
    const files = memoryFiles([[NOTE, new TextEncoder().encode("old")]]);
    files.makeFolder(inFolder(DOCUMENT_ROOT, "zones"));
    const told: FileChange[] = [];
    files.onChange((change) => told.push(change));

    const other = inFolder(DOCUMENT_ROOT, "other.json");
    files.takeAll([[other, new TextEncoder().encode("theirs")]]);
    expect(files.addresses()).toEqual([other]);
    expect(files.exists(NOTE)).toBe(false);
    expect(files.exists(inFolder(DOCUMENT_ROOT, "zones"))).toBe(false);
    // The two roots are always there.
    expect(files.exists(DOCUMENT_ROOT)).toBe(true);
    expect(files.exists(CACHE_ROOT)).toBe(true);
    files.takeAll([]);
    expect(files.entries()).toEqual([]);
    expect(told).toEqual([]);
  });
});
