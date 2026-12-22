import { MAX_FILE_BYTES } from "./importFile";
import { MAX_FLIGHT_FILES, pickFlightFiles } from "./pickFlightFiles";

// Many flight files picked in «Files» (TASK-642): each read only at its
// turn and its copy deleted then; more than 100 kept none.

const mockGetDocument = jest.fn();
jest.mock("expo-document-picker", () => ({
  getDocumentAsync: (...args: unknown[]) => mockGetDocument(...args),
}));

const mockDeleted: string[] = [];
const mockRead: string[] = [];
const mockSizes = new Map<string, number>();
jest.mock("expo-file-system", () => ({
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    get size(): number {
      return mockSizes.get(this.uri) ?? 0;
    }
    async bytes(): Promise<Uint8Array> {
      mockRead.push(this.uri);
      return new Uint8Array([65]);
    }
    delete(): void {
      mockDeleted.push(this.uri);
    }
  },
}));

const asset = (n: number, size = 1) => ({
  uri: `file:///cache/DocumentPicker/f${n}.igc`,
  name: `f${n}.igc`,
  size,
});

beforeEach(() => {
  mockGetDocument.mockReset();
  mockDeleted.length = 0;
  mockRead.length = 0;
  mockSizes.clear();
});

test("many files of any kind, none read until its turn", async () => {
  mockGetDocument.mockResolvedValue({ canceled: false, assets: [asset(1), asset(2)] });
  const picked = await pickFlightFiles();
  expect(mockGetDocument).toHaveBeenCalledWith({
    type: "*/*",
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (picked.kind !== "picked") {
    throw new Error(picked.kind);
  }
  expect(picked.files.map((file) => file.name)).toEqual(["f1.igc", "f2.igc"]);
  expect(mockRead).toEqual([]);
  expect(await picked.files[0].read()).toEqual({
    kind: "picked",
    bytes: new Uint8Array([65]),
  });
  // Read, then its copy gone; the other one still there.
  expect(mockDeleted).toEqual([asset(1).uri]);
  picked.files[1].drop();
  expect(mockDeleted).toEqual([asset(1).uri, asset(2).uri]);
  expect(mockRead).toEqual([asset(1).uri]);
});

test("a file over 25 MB is not read, and its copy is deleted", async () => {
  mockGetDocument.mockResolvedValue({
    canceled: false,
    assets: [asset(1, MAX_FILE_BYTES + 1)],
  });
  const picked = await pickFlightFiles();
  if (picked.kind !== "picked") {
    throw new Error(picked.kind);
  }
  expect(await picked.files[0].read()).toEqual({ kind: "too_big" });
  expect(mockRead).toEqual([]);
  expect(mockDeleted).toEqual([asset(1).uri]);
});

test("more than 100 files: none kept, every copy deleted", async () => {
  const assets = Array.from({ length: MAX_FLIGHT_FILES + 1 }, (_, i) => asset(i));
  mockGetDocument.mockResolvedValue({ canceled: false, assets });
  expect(await pickFlightFiles()).toEqual({ kind: "too_many" });
  expect(mockDeleted).toHaveLength(MAX_FLIGHT_FILES + 1);
  expect(mockRead).toEqual([]);
});

test("exactly 100 files are taken", async () => {
  const assets = Array.from({ length: MAX_FLIGHT_FILES }, (_, i) => asset(i));
  mockGetDocument.mockResolvedValue({ canceled: false, assets });
  const picked = await pickFlightFiles();
  expect(picked.kind === "picked" && picked.files.length).toBe(MAX_FLIGHT_FILES);
});

test("nothing chosen, or a picker that fails", async () => {
  mockGetDocument.mockResolvedValue({ canceled: true, assets: null });
  expect(await pickFlightFiles()).toEqual({ kind: "canceled" });
  mockGetDocument.mockRejectedValue(new Error("no"));
  expect(await pickFlightFiles()).toEqual({ kind: "unreadable" });
});
