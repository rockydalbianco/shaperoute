import { files } from "./memoryFiles";
import { phoneId } from "./prefetch";
import { downloadZone } from "./zones";

/**
 * The zone around the phone carries the session's token (TASK-565 part F2,
 * ADR-0443): only for an account does the server prepare a zone it does
 * not have yet. A zone ahead, or of a place kept, goes without it.
 */

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles"));
jest.mock("expo-file-system/legacy", () => ({ createDownloadResumable: jest.fn() }));

const TRENTO = "foot_45.98370_11.00140_46.15030_11.24160.zone.json.gz";
const HERE: [number, number] = [46.0679, 11.1211];
const URL_BASE = "https://api.example";

function answering(status: number) {
  const headers = {
    "Content-Disposition": `attachment; filename="${TRENTO}"`,
    ETag: '"1-2"',
  };
  return jest.fn(async (_url: string, fileUri: string, _options?: object) => {
    files.set(fileUri, "zone");
    return { uri: fileUri, status, headers, mimeType: null };
  });
}

function headersOf(download: ReturnType<typeof answering>): unknown {
  return (download.mock.calls[0][2] as { headers: unknown }).headers;
}

beforeEach(() => {
  files.clear();
});

test("the zone around the phone is asked with the token when signed in", async () => {
  const download = answering(200);
  await downloadZone(URL_BASE, "foot", HERE, { apiKey: "key", token: "tok", download });
  expect(headersOf(download)).toEqual({
    "X-API-Key": "key",
    Authorization: "Bearer tok",
  });
});

test("without an account it is asked as before", async () => {
  const download = answering(404);
  const answer = await downloadZone(URL_BASE, "foot", HERE, {
    apiKey: "key",
    token: null,
    download,
  });
  expect(headersOf(download)).toEqual({ "X-API-Key": "key" });
  expect(answer).toEqual({ kind: "none" });
});

test("a zone ahead and a place kept never carry the token", async () => {
  const ahead = answering(200);
  await downloadZone(URL_BASE, "foot", HERE, {
    apiKey: "key",
    token: "tok",
    prefetch: true,
    download: ahead,
  });
  expect(headersOf(ahead)).toEqual({ "X-API-Key": "key", "X-Phone-Id": phoneId() });
  files.clear();
  const place = answering(200);
  await downloadZone(URL_BASE, "foot", HERE, {
    apiKey: "key",
    token: "tok",
    kept: true,
    download: place,
  });
  expect(headersOf(place)).toEqual({ "X-API-Key": "key" });
});
