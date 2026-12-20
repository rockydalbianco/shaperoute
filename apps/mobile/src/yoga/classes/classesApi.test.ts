import type { YogaClass } from "@shaperoute/shared-types";
import mine from "@shaperoute/shared-types/fixtures/my-yoga-classes.json";
import bookings from "@shaperoute/shared-types/fixtures/yoga-class-bookings.json";
import request from "@shaperoute/shared-types/fixtures/yoga-class-request.json";
import one from "@shaperoute/shared-types/fixtures/yoga-class.json";
import list from "@shaperoute/shared-types/fixtures/yoga-classes.json";

import { answers, apiError } from "../../account/testing";
import {
  bookYogaClass,
  cancelYogaClass,
  changeYogaClass,
  classProblem,
  createYogaClass,
  fetchYogaClassBookings,
  fetchYogaTeacherMe,
  isYogaClassBookings,
  isYogaTeacherMe,
  fetchMyYogaClasses,
  fetchYogaClass,
  fetchYogaClasses,
  isMyYogaClasses,
  isYogaClass,
  isYogaClasses,
  unbookYogaClass,
  yourClass,
} from "./classesApi";

// The live yoga classes of the API (TASK-548 part B, ADR-0432), read with
// the examples of packages/shared-types, the ones the API's tests validate.

const API = "http://api";
const lesson = one as YogaClass;

describe("reading the classes", () => {
  it("takes the examples of the API", () => {
    expect(isYogaClass(one)).toBe(true);
    expect(isYogaClasses(list)).toBe(true);
    expect(isMyYogaClasses(mine)).toBe(true);
  });

  it("refuses a link that is not https, a level or a teacher it does not know", () => {
    expect(isYogaClass({ ...one, link: "http://meet.example.com/x" })).toBe(false);
    expect(isYogaClass({ ...one, link: "javascript:alert(1)" })).toBe(false);
    expect(isYogaClass({ ...one, level: "hot" })).toBe(false);
    expect(isYogaClass({ ...one, language: "pt" })).toBe(false);
    expect(isYogaClass({ ...one, status: "soon" })).toBe(false);
    expect(isYogaClass({ ...one, teacher: { username: "ada_yoga" } })).toBe(false);
    expect(isYogaClass({ ...one, seats_left: -1 })).toBe(false);
    expect(isYogaClasses({ classes: [one, { id: "x" }] })).toBe(false);
    expect(isMyYogaClasses({ booked: [one] })).toBe(false);
  });
});

describe("asking the API", () => {
  it("asks each address with the account", async () => {
    const fetchFn = answers(
      { status: 200, body: list },
      { status: 200, body: one },
      { status: 200, body: mine },
      { status: 204 },
      { status: 204 },
    );
    const options = { fetchFn: fetchFn as unknown as typeof fetch, key: null };
    expect((await fetchYogaClasses(API, "tok", options)).kind).toBe("ok");
    expect((await fetchYogaClass(API, "tok", lesson.id, options)).kind).toBe("ok");
    expect((await fetchMyYogaClasses(API, "tok", options)).kind).toBe("ok");
    expect(await bookYogaClass(API, "tok", lesson.id, options)).toEqual({
      kind: "ok",
      value: null,
    });
    expect((await unbookYogaClass(API, "tok", lesson.id, options)).kind).toBe("ok");
    const asked = fetchFn.mock.calls.map(([url, init]) => [init?.method, url]);
    expect(asked).toEqual([
      ["GET", `${API}/yoga-classes`],
      ["GET", `${API}/yoga-classes/${lesson.id}`],
      ["GET", `${API}/me/yoga-classes`],
      ["PUT", `${API}/yoga-classes/${lesson.id}/booking`],
      ["DELETE", `${API}/yoga-classes/${lesson.id}/booking`],
    ]);
    const headers = fetchFn.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer tok");
  });

  it("an API of before has no class: a 404", async () => {
    const fetchFn = answers({ status: 404, body: apiError("http_error", "Not Found") });
    const outcome = await fetchYogaClasses(API, "tok", {
      fetchFn: fetchFn as unknown as typeof fetch,
      key: null,
    });
    expect(outcome).toMatchObject({ kind: "api_error", code: "http_error" });
  });
});

describe("what the page says when the API refuses", () => {
  it("the last seat gone: «Class full»", () => {
    const outcome = {
      kind: "api_error" as const,
      code: "http_error" as const,
      message: "The class is full.",
      suggested_distance_m: null,
      retryAfterS: null,
    };
    expect(classProblem(outcome)).toBe("Class full");
    expect(classProblem({ ...outcome, message: "No yoga class with this id." })).toBe(
      "Something went wrong.",
    );
  });

  it("a class cancelled or started meanwhile: the API's words", () => {
    const outcome = {
      kind: "api_error" as const,
      code: "invalid_request" as const,
      message: "The class was cancelled.",
      suggested_distance_m: null,
      retryAfterS: null,
    };
    expect(classProblem(outcome)).toBe("The class was cancelled.");
  });

  it("no connection, and nothing when it went well", () => {
    expect(classProblem({ kind: "unreachable", url: API })).toContain("No connection.");
    expect(classProblem({ kind: "ok", value: null })).toBeNull();
  });
});

describe("«Your class»", () => {
  it("is the nearest booked, a cancelled one too; none without", () => {
    expect(yourClass(mine as never)?.title).toBe("Morning flow");
    const cancelled = mine.booked[1] as YogaClass;
    expect(yourClass({ booked: [cancelled], teaching: [] })?.status).toBe("cancelled");
    expect(yourClass({ booked: [], teaching: [lesson] })).toBeNull();
  });
});

describe("the teacher's side", () => {
  it("reads the teacher's answer and who booked", () => {
    expect(isYogaTeacherMe({ teacher: false, about: null })).toBe(true);
    expect(isYogaTeacherMe({ teacher: "yes", about: null })).toBe(false);
    expect(isYogaClassBookings(bookings)).toBe(true);
    expect(isYogaClassBookings({ people: [{ username: "x" }], total: 1 })).toBe(false);
  });

  it("publishes, changes, cancels and lists who booked", async () => {
    const fetchFn = answers(
      { status: 200, body: { teacher: true, about: null } },
      { status: 201, body: one },
      { status: 200, body: one },
      { status: 204 },
      { status: 200, body: bookings },
    );
    const options = { fetchFn: fetchFn as unknown as typeof fetch, key: null };
    const asked = request as Parameters<typeof createYogaClass>[2];
    expect((await fetchYogaTeacherMe(API, "tok", options)).kind).toBe("ok");
    expect((await createYogaClass(API, "tok", asked, options)).kind).toBe("ok");
    const { link: _kept, ...change } = asked;
    expect((await changeYogaClass(API, "tok", lesson.id, change, options)).kind).toBe(
      "ok",
    );
    expect((await cancelYogaClass(API, "tok", lesson.id, options)).kind).toBe("ok");
    expect((await fetchYogaClassBookings(API, "tok", lesson.id, options)).kind).toBe(
      "ok",
    );
    const asks = fetchFn.mock.calls.map(([url, init]) => [init?.method, url]);
    expect(asks).toEqual([
      ["GET", `${API}/me/yoga-teacher`],
      ["POST", `${API}/yoga-classes`],
      ["PUT", `${API}/yoga-classes/${lesson.id}`],
      ["DELETE", `${API}/yoga-classes/${lesson.id}`],
      ["GET", `${API}/yoga-classes/${lesson.id}/bookings`],
    ]);
    expect(JSON.parse(String(fetchFn.mock.calls[1][1]?.body))).toEqual(request);
    expect(JSON.parse(String(fetchFn.mock.calls[2][1]?.body))).not.toHaveProperty(
      "link",
    );
  });

  it("a title the filter refuses: the negative comments' line", () => {
    expect(
      classProblem({
        kind: "api_error",
        code: "comment_rejected",
        message: "…",
        suggested_distance_m: null,
        retryAfterS: null,
      }),
    ).toBe("You can't write negative comments in this app. Try another app.");
  });
});
