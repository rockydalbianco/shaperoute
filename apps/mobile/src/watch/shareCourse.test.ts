import * as Sharing from "expo-sharing";

import { GPX_UTI } from "../route/shareGpx";
import { FIT_UTI, shareCourse } from "./shareCourse";

// The course through the share sheet (TASK-599 part A3): the file in the
// cache folder only while the sheet is open.

const mockFiles = new Map<string, Uint8Array | string>();

jest.mock("expo-file-system", () => ({
  Paths: { cache: { uri: "file:///cache/" } },
  File: class {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    create() {
      mockFiles.set(this.uri, "");
    }
    write(data: Uint8Array | string) {
      mockFiles.set(this.uri, data);
    }
    delete() {
      mockFiles.delete(this.uri);
    }
  },
}));
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

const isAvailable = jest.mocked(Sharing.isAvailableAsync);
const share = jest.mocked(Sharing.shareAsync);
const FIT = new Uint8Array([14, 16, 0, 0, 0, 0, 0, 0, 0x2e, 0x46, 0x49, 0x54]);
const URI = "file:///cache/muw-star-1km.fit";

beforeEach(() => {
  mockFiles.clear();
  isAvailable.mockReset();
  share.mockReset();
});

test("writes the bytes, shares them as FIT and deletes the file after", async () => {
  isAvailable.mockResolvedValue(true);
  let during: Uint8Array | string | undefined;
  share.mockImplementation(async (uri) => {
    during = mockFiles.get(uri);
  });
  await expect(shareCourse(FIT, "muw-star-1km.fit", "fit")).resolves.toBe("shared");
  expect(during).toBe(FIT);
  expect(share).toHaveBeenCalledWith(URI, {
    mimeType: "application/vnd.ant.fit",
    UTI: FIT_UTI,
    dialogTitle: "Send to watch",
  });
  expect(mockFiles.size).toBe(0);
});

test("a GPX goes as GPX", async () => {
  isAvailable.mockResolvedValue(true);
  share.mockResolvedValue();
  await shareCourse(new Uint8Array([60]), "a.gpx", "gpx");
  expect(share).toHaveBeenCalledWith("file:///cache/a.gpx", {
    mimeType: "application/gpx+xml",
    UTI: GPX_UTI,
    dialogTitle: "Send to watch",
  });
});

test("the file is deleted when the sheet fails too", async () => {
  isAvailable.mockResolvedValue(true);
  share.mockRejectedValue(new Error("closed"));
  await expect(shareCourse(FIT, "muw-star-1km.fit", "fit")).rejects.toThrow("closed");
  expect(mockFiles.size).toBe(0);
});

test("without a share sheet, or with no bytes, nothing is written", async () => {
  isAvailable.mockResolvedValue(false);
  await expect(shareCourse(FIT, "a.fit", "fit")).resolves.toBe("no_sharing");
  isAvailable.mockResolvedValue(true);
  await expect(shareCourse(new Uint8Array(), "a.fit", "fit")).resolves.toBe(
    "no_sharing",
  );
  expect(mockFiles.size).toBe(0);
  expect(share).not.toHaveBeenCalled();
});
