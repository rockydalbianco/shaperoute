/// <reference types="node" />

import { act, render, screen } from "@testing-library/react-native";
import { Asset } from "expo-asset";
import { readFileSync } from "fs";
import { join } from "path";

import { nativeBackupExclusion } from "../../modules/backup-exclusion";
import {
  Directory,
  files,
  inBackup,
  markedFolders,
  Paths,
  resetDisk,
  swiftModule,
} from "../storage/backupDisk.testing";
import { PhoneEngineView } from "./PhoneEngineView";
import { PhoneEngine } from "./phoneEngine";

// The view that lives once in the app keeps two folders out of the phone's
// backup (TASK-714): at each start those already there, and the one of the
// zones when it makes it for the engine's page.

jest.mock("expo-file-system", () =>
  jest.requireActual("../storage/backupDisk.testing"),
);
jest.mock("expo-file-system/legacy", () => ({ createDownloadResumable: jest.fn() }));
jest.mock("expo-asset", () => ({ Asset: { loadAsync: jest.fn() } }));
jest.mock("react-native-webview");
jest.mock("../../modules/backup-exclusion", () => ({
  nativeBackupExclusion: jest.fn(),
}));

const ZONES = "file:///documents/engine/zones/";
const PHONE_ONLY = "file:///documents/phone-only/";
const PAGE = "file:///documents/engine/index.html";

/** The folders as a build without the module left them. */
function leftByAnOlderBuild(): void {
  for (const name of ["engine/zones", "phone-only"]) {
    new Directory(Paths.document, name).create({ intermediates: true });
  }
  files.set(`${ZONES}a.zone.json.gz`, "a map");
  files.set(`${PHONE_ONLY}days.12.json`, "{}");
}

beforeEach(() => {
  resetDisk();
  jest.mocked(nativeBackupExclusion).mockReset().mockReturnValue(swiftModule);
  jest
    .mocked(Asset.loadAsync)
    .mockResolvedValue([
      { localUri: "file:///cache/1.zip" },
      { localUri: "file:///cache/2.zip" },
    ] as Asset[]);
});

test("a start of the app marks the folders already there, the engine never wanted", async () => {
  leftByAnOlderBuild();
  expect(inBackup()).toHaveLength(2);
  await render(<PhoneEngineView engine={new PhoneEngine()} />);
  expect(screen.queryByTestId("phone-engine")).toBeNull();
  expect(markedFolders()).toEqual([ZONES, PHONE_ONLY]);
  expect(inBackup()).toEqual([]);
});

test("the app mounts the view at every start, under no condition", () => {
  const app = readFileSync(join(__dirname, "../../App.tsx"), "utf8");
  const body = /\nexport default function App\(\) \{\n([^]*?)\n\}\n/.exec(app)?.[1];
  expect(body).toBeDefined();
  // One return, and the view on a line of its own in it, beside the pages.
  expect(body?.match(/\breturn\b/g)).toHaveLength(1);
  expect(body).toMatch(/\n {6}<PhoneEngineView \/>\n {4}<\/SafeAreaProvider>/);
});

test("once at each start, not at each drawing", async () => {
  leftByAnOlderBuild();
  const excludeFolder = jest.fn(swiftModule.excludeFolder);
  jest.mocked(nativeBackupExclusion).mockReturnValue({ excludeFolder });
  const engine = new PhoneEngine();
  const view = await render(<PhoneEngineView engine={engine} />);
  await view.rerender(<PhoneEngineView engine={engine} />);
  expect(excludeFolder.mock.calls).toEqual([[ZONES], [PHONE_ONLY]]);
});

test("the folder made for the engine's page is marked, the page beside it is not", async () => {
  const engine = new PhoneEngine();
  await render(<PhoneEngineView engine={engine} />);
  expect(markedFolders()).toEqual([]);
  await act(async () => {
    engine.warmUp();
  });
  await screen.findByTestId("phone-engine");
  expect(markedFolders()).toEqual([ZONES]);
  expect(inBackup()).toEqual([PAGE]);
});

test("without the module the engine opens as before", async () => {
  jest.mocked(nativeBackupExclusion).mockReturnValue(null);
  leftByAnOlderBuild();
  const engine = new PhoneEngine();
  await render(<PhoneEngineView engine={engine} />);
  await act(async () => {
    engine.warmUp();
  });
  expect(await screen.findByTestId("phone-engine")).toBeTruthy();
  expect(markedFolders()).toEqual([]);
});
