import { memoryFiles, type MemoryFiles } from "./memoryFiles";
import {
  isPageOpen,
  NOT_OPEN,
  ownChange,
  pageClosed,
  pageFiles,
  pageOpened,
} from "./thisPage";

const A = "file:///document/a.json";

afterEach(() => pageClosed());

describe("the page's files", () => {
  it("answer nothing before the page is opened: every call throws", () => {
    expect(isPageOpen()).toBe(false);
    const calls: (() => unknown)[] = [
      () => pageFiles.exists(A),
      () => pageFiles.isFolder(A),
      () => pageFiles.text(A),
      () => pageFiles.bytes(A),
      () => pageFiles.size(A),
      () => pageFiles.create(A),
      () => pageFiles.write(A, "x"),
      () => pageFiles.makeFolder(A),
      () => pageFiles.remove(A),
      () => pageFiles.move(A, A),
      () => pageFiles.copy(A, A),
      () => pageFiles.list(A),
      () => pageFiles.entries(),
      () => pageFiles.addresses(),
      () => pageFiles.onChange(() => {}),
      () => pageFiles.take({ uri: A, bytes: null }),
      () => pageFiles.takeAll([]),
    ];
    // One call for each member: a new one must be added here too.
    expect(calls).toHaveLength(Object.keys(pageFiles).length);
    for (const call of calls) {
      expect(call).toThrow(NOT_OPEN);
    }
  });

  it("are the files the opening gave, read and written", () => {
    const files = memoryFiles();
    files.write(A, "kept");
    pageOpened({ files, ownChange: () => {} });
    expect(isPageOpen()).toBe(true);

    expect(pageFiles.exists(A)).toBe(true);
    expect(pageFiles.text(A)).toBe("kept");
    pageFiles.write("file:///document/b.json", "new");
    expect(files.text("file:///document/b.json")).toBe("new");
    pageFiles.remove(A);
    expect(files.exists(A)).toBe(false);
  });

  it("pass every member on with what it was given", () => {
    const given: Record<string, unknown[]> = {};
    const record = new Proxy({} as MemoryFiles, {
      get:
        (_target, name: string) =>
        (...parts: unknown[]) => {
          given[name] = parts;
          return name;
        },
    });
    pageOpened({ files: record, ownChange: () => {} });

    const heard = (): void => {};
    const change = { uri: A, bytes: null };
    const kept: [string, Uint8Array][] = [];
    expect(pageFiles.create(A, { overwrite: true })).toBe("create");
    pageFiles.move(A, "b");
    pageFiles.copy(A, "c");
    pageFiles.onChange(heard);
    pageFiles.take(change);
    pageFiles.takeAll(kept);
    pageFiles.list("d");
    expect(given).toEqual({
      create: [A, { overwrite: true }],
      move: [A, "b"],
      copy: [A, "c"],
      onChange: [heard],
      take: [change],
      takeAll: [kept],
      list: ["d"],
    });
  });

  it("change with a later opening", () => {
    const first = memoryFiles();
    const second = memoryFiles();
    second.write(A, "second");
    pageOpened({ files: first, ownChange: () => {} });
    pageOpened({ files: second, ownChange: () => {} });
    expect(pageFiles.text(A)).toBe("second");
  });
});

describe("what the page wrote itself", () => {
  it("is told to whoever the opening named, and to nobody before", () => {
    expect(() => ownChange()).not.toThrow();
    const told = jest.fn();
    pageOpened({ files: memoryFiles(), ownChange: told });
    ownChange();
    ownChange();
    expect(told).toHaveBeenCalledTimes(2);
  });
});
