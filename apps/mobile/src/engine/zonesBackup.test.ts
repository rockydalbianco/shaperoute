import { nativeBackupExclusion } from "../../modules/backup-exclusion";
import {
  files,
  inBackup,
  markedFolders,
  resetDisk,
  restoreFromBackup,
  swiftModule,
} from "../storage/backupDisk.testing";
import { keepFoldersOutOfBackup } from "../storage/outOfBackup";
import { downloadAhead, keepFeaturedPlace, readAhead } from "./aheadZones";
import { addPlace, keepPlaces, readPlaces } from "./keptPlaces";
import { DAY_MS, phoneId } from "./prefetch";
import {
  coveringZone,
  deleteZones,
  downloadZone,
  savedBytes,
  savedZones,
  zoneUri,
} from "./zones";

// The maps for drawing offline and the phone's backup (TASK-714): the folder
// of the zones is out of it after every way it is made, the small files
// beside it are in it, and a phone restored from it downloads the maps again
// by itself.

jest.mock("expo-file-system", () =>
  jest.requireActual("../storage/backupDisk.testing"),
);
jest.mock("expo-file-system/legacy", () => ({ createDownloadResumable: jest.fn() }));
jest.mock("../../modules/backup-exclusion", () => ({
  nativeBackupExclusion: jest.fn(),
}));

const BASE = "https://api.example";
const LEVICO: [number, number] = [46.0122, 11.2986];
const ZONE = "foot_45.95830_11.22070_46.06620_11.37660.zone.json.gz";
const ZONES = "file:///documents/engine/zones/";
const INDEX = "file:///documents/engine/zones.json";
const NOW = 1_000_000;

/** The phone's download: `body` lands in the file it is given, and `during`
 * looks at the disk while the file is there and has no name yet. */
function sending(body: string, etag: string, during: () => void = () => {}) {
  return jest.fn(async (_url: string, fileUri: string, _options?: object) => {
    files.set(fileUri, body);
    during();
    return {
      uri: fileUri,
      status: 200,
      headers: {
        "Content-Disposition": `attachment; filename="${ZONE}"`,
        ETag: etag,
      },
      mimeType: null,
    };
  });
}

function download(body: string, etag = '"1"', during?: () => void) {
  return downloadZone(BASE, "foot", LEVICO, {
    apiKey: null,
    token: null,
    now: () => NOW,
    download: sending(body, etag, during),
  });
}

/** The server that has every place ready. */
const ready = jest.fn(
  async (_url: RequestInfo | URL, _init?: RequestInit) =>
    new Response('{"state":"ready"}', { status: 200 }),
);

beforeEach(() => {
  resetDisk();
  ready.mockClear();
  jest.mocked(nativeBackupExclusion).mockReset().mockReturnValue(swiftModule);
});

describe("the folder of the zones is out of the backup", () => {
  test("from before the first byte lands in it", async () => {
    const during = jest.fn(() => {
      expect([...files.keys()]).toEqual([`${ZONES}.foot.download`]);
      expect(inBackup()).toEqual([]);
    });
    const answer = await download("first", '"1"', during);
    expect(during).toHaveBeenCalledTimes(1);
    expect(answer.kind).toBe("saved");
    expect(markedFolders()).toEqual([ZONES]);
    expect(inBackup()).toEqual([INDEX]);
  });

  test("after a map was replaced", async () => {
    await download("first", '"1"');
    await download("the second, longer", '"2"');
    expect(files.get(`${ZONES}${ZONE}`)).toBe("the second, longer");
    expect(savedZones()).toHaveLength(1);
    expect(inBackup()).toEqual([INDEX]);
  });

  test("after «Delete» and a new download: the new folder is marked too", async () => {
    await download("first");
    deleteZones();
    expect(markedFolders()).toEqual([]);
    await download("again");
    expect(files.get(`${ZONES}${ZONE}`)).toBe("again");
    expect(markedFolders()).toEqual([ZONES]);
    expect(inBackup()).toEqual([INDEX]);
  });

  test("from the next start, for the maps an older build left in the backup", async () => {
    jest.mocked(nativeBackupExclusion).mockReturnValue(null);
    await download("first");
    expect(inBackup()).toEqual([INDEX, `${ZONES}${ZONE}`]);
    // The build with the module, opened with no signal: nothing downloads.
    jest.mocked(nativeBackupExclusion).mockReturnValue(swiftModule);
    keepFoldersOutOfBackup();
    expect(inBackup()).toEqual([INDEX]);
  });
});

test("a phone that refuses the mark still gets its maps", async () => {
  jest.mocked(nativeBackupExclusion).mockReturnValue({
    excludeFolder: () => {
      throw new Error("Operation not permitted");
    },
  });
  expect((await download("first")).kind).toBe("saved");
  expect(savedZones().map((zone) => zone.name)).toEqual([ZONE]);
});

test("what the person chose stays in the backup: the places, the cities, the index", async () => {
  await download("first");
  addPlace("Levico Terme, Trentino", LEVICO, "foot");
  keepFeaturedPlace("Trento", { label: "Trento", point: [46.0679, 11.1211] });
  phoneId();
  expect(inBackup()).toEqual([
    "file:///documents/engine/ahead.json",
    "file:///documents/engine/places.json",
    "file:///documents/engine/prefetch.json",
    INDEX,
  ]);
});

describe("on a phone restored from the backup", () => {
  /** A phone with one place kept and its map, then the phone restored from
   * its backup: the index and the places are there, the map is not. */
  async function restored(): Promise<void> {
    addPlace("Levico Terme, Trentino", LEVICO, "foot");
    await keepPlaces(BASE, {
      apiKey: null,
      token: null,
      fetchFn: ready,
      now: () => NOW,
      download: (base, network, point, options) =>
        downloadZone(base, network, point, {
          ...options,
          download: sending("the map", '"1"'),
        }),
    });
    expect(readPlaces()).toMatchObject([{ status: "ready", zone: ZONE }]);
    restoreFromBackup();
    expect([...files.keys()].sort()).toEqual([
      "file:///documents/engine/places.json",
      "file:///documents/engine/prefetch.json",
      INDEX,
    ]);
    expect(files.get(INDEX)).toContain(ZONE);
    expect(files.get("file:///documents/engine/places.json")).toContain(ZONE);
    ready.mockClear();
  }

  test("the index names maps that are not there: none counts as saved", async () => {
    await restored();
    expect(savedZones()).toEqual([]);
    expect(savedBytes()).toBe(0);
    expect(coveringZone(savedZones(), "foot", LEVICO)).toBeNull();
  });

  test("the place kept is asked again at the next opening, and comes back", async () => {
    await restored();
    expect(readPlaces()).toEqual([
      expect.objectContaining({
        label: "Levico Terme, Trentino",
        status: "preparing",
        zone: null,
        waitUntil: 0,
      }),
    ]);
    const send = sending("the map again", '"1"');
    await keepPlaces(BASE, {
      apiKey: null,
      token: null,
      fetchFn: ready,
      now: () => NOW,
      download: (base, network, point, options) =>
        downloadZone(base, network, point, { ...options, download: send }),
    });
    expect(ready).toHaveBeenCalledTimes(1);
    // Asked whole: with the ETag of the lost file the server would answer
    // «not changed», and the map would never come.
    expect(send.mock.calls[0][2]).toEqual({ headers: {} });
    expect(readPlaces()).toMatchObject([{ status: "ready", zone: ZONE }]);
    const [zone] = savedZones();
    expect(zone).toMatchObject({ name: ZONE, kept: true });
    expect(files.get(zoneUri(zone))).toBe("the map again");
    expect(inBackup()).not.toContain(zoneUri(zone));
    expect(markedFolders()).toEqual([ZONES]);
  });

  test("the map around the phone is asked whole too", async () => {
    await restored();
    const send = sending("the map again", '"1"');
    const answer = await downloadZone(BASE, "foot", LEVICO, {
      apiKey: null,
      token: null,
      now: () => NOW,
      download: send,
    });
    expect(send.mock.calls[0][2]).toEqual({ headers: {} });
    expect(answer.kind).toBe("saved");
    expect(inBackup()).not.toContain(`${ZONES}${ZONE}`);
  });

  test("the zones of the cities ahead come back within a day", async () => {
    const send = sending("a town near", '"1"');
    const round = (now: number) =>
      downloadAhead(BASE, LEVICO, "foot", {
        now: () => now,
        search: async () => [],
        recent: () => [],
        nearby: async () => [{ label: "Levico Terme", point: LEVICO }],
        download: (base, network, point, options) =>
          downloadZone(base, network, point, {
            ...options,
            apiKey: null,
            download: send,
          }),
      });
    expect(await round(NOW)).toBe("done");
    restoreFromBackup();
    // The backup remembers that the round of the day was done, not that its
    // maps are gone: the next round, a day later at most, finds none there.
    expect(readAhead().doneAt).toBe(NOW);
    expect(await round(NOW + DAY_MS - 1)).toBe("lately");
    expect(savedZones()).toEqual([]);
    send.mockClear();
    expect(await round(NOW + DAY_MS)).toBe("done");
    expect(send).toHaveBeenCalledTimes(1);
    expect(savedZones().map((zone) => zone.name)).toEqual([ZONE]);
  });
});
