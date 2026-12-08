import {
  CACHE_ROOT,
  DOCUMENT_ROOT,
  type FileChange,
  folderUri,
  inFolder,
  memoryFiles,
  nameOf,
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
