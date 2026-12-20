import {
  type CourseRequest,
  courseActivity,
  courseFileNameOf,
  isCourseFile,
  requestCourseFile,
} from "./courseFile";

// POST /course (TASK-599 part A2/A3): the route as a FIT course or a GPX.

const FIT = new Uint8Array([14, 16, 0, 0, 0, 0, 0, 0, 0x2e, 0x46, 0x49, 0x54, 0, 0, 9]);
const GPX = new TextEncoder().encode(
  '<?xml version="1.0"?>\n<gpx version="1.1"></gpx>',
);

const BODY: CourseRequest = {
  format: "fit",
  name: "Star",
  distance_m: 5000,
  points: [
    [46.0, 11.3],
    [46.001, 11.3],
  ],
  directions: [{ point: [46.001, 11.3], distance_m: 111, turn: "left", street: null }],
  walks: [],
};

function answering(
  data: Uint8Array,
  { ok = true, status = 200, disposition = null as string | null } = {},
) {
  return jest.fn(() =>
    Promise.resolve({
      ok,
      status,
      arrayBuffer: () => Promise.resolve(data.buffer),
      headers: { get: () => disposition },
    } as unknown as Response),
  );
}

test("posts the route with the key and gets the file and its name", async () => {
  const fetchFn = answering(FIT, {
    disposition: 'attachment; filename="muw-Star-5km-2026-12-09.fit"',
  });
  const outcome = await requestCourseFile("http://api", BODY, fetchFn, "k".repeat(16));
  expect(outcome).toEqual({
    kind: "file",
    data: FIT,
    fileName: "muw-Star-5km-2026-12-09.fit",
  });
  expect(fetchFn).toHaveBeenCalledWith("http://api/course", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-Key": "k".repeat(16) },
    body: JSON.stringify(BODY),
  });
});

test("a GPX is a GPX", async () => {
  const outcome = await requestCourseFile(
    "http://api",
    { ...BODY, format: "gpx" },
    answering(GPX),
    null,
  );
  expect(outcome).toEqual({ kind: "file", data: GPX, fileName: "muw.gpx" });
});

test.each([
  ["a 404", answering(FIT, { ok: false, status: 404 })],
  ["a 500", answering(FIT, { ok: false, status: 503 })],
  ["an empty answer", answering(new Uint8Array())],
  ["a GPX for a FIT", answering(GPX)],
  ["no network", jest.fn(() => Promise.reject(new Error("offline")))],
  [
    "a broken body",
    jest.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        arrayBuffer: () => Promise.reject(new Error("cut")),
        headers: { get: () => null },
      } as unknown as Response),
    ),
  ],
])("%s is a failure, never a file", async (_, fetchFn) => {
  await expect(requestCourseFile("http://api", BODY, fetchFn, null)).resolves.toEqual({
    kind: "failed",
  });
});

test("only a plain file name of the format is taken", () => {
  expect(courseFileNameOf('attachment; filename="muw-a-1km.fit"', "fit")).toBe(
    "muw-a-1km.fit",
  );
  expect(courseFileNameOf('attachment; filename="../x.fit"', "fit")).toBe("muw.fit");
  expect(courseFileNameOf('attachment; filename="a.gpx"', "fit")).toBe("muw.fit");
  expect(courseFileNameOf(null, "gpx")).toBe("muw.gpx");
});

test("a FIT file has its mark, a GPX its element", () => {
  expect(isCourseFile(FIT, "fit")).toBe(true);
  expect(isCourseFile(FIT.subarray(0, 12), "fit")).toBe(false);
  expect(isCourseFile(GPX, "gpx")).toBe(true);
  expect(isCourseFile(FIT, "gpx")).toBe(false);
});

test("an activity the API does not know is asked as a run", () => {
  expect(courseActivity("cycling")).toBe("cycling");
  expect(courseActivity(undefined)).toBeUndefined();
  expect(courseActivity("gym")).toBeUndefined();
});
