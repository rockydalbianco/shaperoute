/// <reference types="node" />

import { readFileSync } from "fs";
import { join } from "path";

import { nativeBackupExclusion } from "../../modules/backup-exclusion";
import { FOLDERS } from "../../plugins/withBackupRules";
import { PHONE_ONLY_FOLDER } from "../cycle/phoneOnlyFile";
import { zonesDirectory } from "../engine/zones";
import {
  Directory,
  folders,
  markedFolders,
  Paths,
  resetDisk,
  swiftModule,
} from "./backupDisk.testing";
import { keepFoldersOutOfBackup, keepOutOfBackup, OUT_OF_BACKUP } from "./outOfBackup";

// The folders kept out of the phone's backup (TASK-714): which ones, and an
// app that goes on without the native module.

jest.mock("expo-file-system", () => jest.requireActual("./backupDisk.testing"));
jest.mock("expo-file-system/legacy", () => ({ createDownloadResumable: jest.fn() }));
jest.mock("../../modules/backup-exclusion", () => ({
  nativeBackupExclusion: jest.fn(),
}));

const native = jest.mocked(nativeBackupExclusion);
const ZONES = "file:///documents/engine/zones/";
const PHONE_ONLY = "file:///documents/phone-only/";

function make(...names: string[]): void {
  for (const name of names) {
    new Directory(Paths.document, name).create({
      idempotent: true,
      intermediates: true,
    });
  }
}

beforeEach(() => {
  resetDisk();
  native.mockReset().mockReturnValue(swiftModule);
});

test("the two folders, and no other, are where the app writes the maps and what stays here", () => {
  const uris = OUT_OF_BACKUP.map((name) => new Directory(Paths.document, name).uri);
  expect(uris).toEqual([
    zonesDirectory().uri,
    new Directory(Paths.document, PHONE_ONLY_FOLDER).uri,
  ]);
  expect(uris).toEqual([ZONES, PHONE_ONLY]);
});

test("Android's rules name the same folders", () => {
  expect(FOLDERS).toEqual(OUT_OF_BACKUP.map((name) => `${name}/`));
});

test("a start of the app marks the two folders, not the one the maps are in", () => {
  make("engine/zones", "phone-only", "another");
  keepFoldersOutOfBackup();
  expect(markedFolders()).toEqual([ZONES, PHONE_ONLY]);
  expect([...folders.keys()].sort()).toEqual([
    "file:///documents/",
    "file:///documents/another/",
    "file:///documents/engine/",
    ZONES,
    PHONE_ONLY,
  ]);
});

test("a start marks what is there and makes no folder", () => {
  make("engine");
  keepFoldersOutOfBackup();
  expect(markedFolders()).toEqual([]);
  expect([...folders.keys()]).toEqual([
    "file:///documents/",
    "file:///documents/engine/",
  ]);
});

test("marking says whether the phone has the folder marked", () => {
  expect(keepOutOfBackup(zonesDirectory())).toBe("refused");
  make("engine/zones");
  expect(keepOutOfBackup(zonesDirectory())).toBe("marked");
  expect(keepOutOfBackup(zonesDirectory())).toBe("marked");
});

test("without the module nothing is marked and nothing breaks", () => {
  native.mockReturnValue(null);
  make("engine/zones");
  expect(() => keepFoldersOutOfBackup()).not.toThrow();
  expect(keepOutOfBackup(zonesDirectory())).toBe("no module");
  expect(markedFolders()).toEqual([]);
});

test("a phone that refuses one folder is still asked for the next", () => {
  const excludeFolder = jest.fn((_uri: string): boolean => {
    throw new Error("Operation not permitted");
  });
  native.mockReturnValue({ excludeFolder });
  expect(keepOutOfBackup(zonesDirectory())).toBe("refused");
  excludeFolder.mockClear();
  expect(() => keepFoldersOutOfBackup()).not.toThrow();
  expect(excludeFolder.mock.calls).toEqual([[ZONES], [PHONE_ONLY]]);
});

test("nothing that breaks here reaches the start of the app", () => {
  native.mockImplementation(() => {
    throw new Error("no modules yet");
  });
  expect(() => keepFoldersOutOfBackup()).not.toThrow();
  expect(keepOutOfBackup(zonesDirectory())).toBe("refused");
});

test("the module the tests run with is the real one: not there", () => {
  const real = jest.requireActual<typeof import("../../modules/backup-exclusion")>(
    "../../modules/backup-exclusion",
  );
  expect(real.nativeBackupExclusion()).toBeNull();
});

test("the Swift module has the name and the function the app asks for", () => {
  // CI compiles no Swift: a name changed on one side alone would only show
  // as a folder never marked.
  const folder = join(__dirname, "../../modules/backup-exclusion");
  const swift = readFileSync(join(folder, "ios/BackupExclusionModule.swift"), "utf8");
  const index = readFileSync(join(folder, "index.ts"), "utf8");
  const config = JSON.parse(
    readFileSync(join(folder, "expo-module.config.json"), "utf8"),
  ) as { platforms: string[]; apple: { modules: string[] } };
  const asked = /requireOptionalNativeModule<\w+>\("(\w+)"\)/.exec(index)?.[1];
  expect(asked).toBeDefined();
  expect(swift).toContain(`Name("${asked}")`);
  expect(swift).toContain('Function("excludeFolder") { (folder: URL) -> Bool in');
  expect(index).toContain("excludeFolder(uri: string): boolean;");
  expect(config).toEqual({
    platforms: ["apple"],
    apple: { modules: ["BackupExclusionModule"] },
  });
  expect(swift).toContain(`public class ${config.apple.modules[0]}: Module {`);
});
