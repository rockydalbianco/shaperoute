import assert from "node:assert/strict";
import { test } from "node:test";

import mine from "../fixtures/my-yoga-classes.json" with { type: "json" };
import bookings from "../fixtures/yoga-class-bookings.json" with { type: "json" };
import request from "../fixtures/yoga-class-request.json" with { type: "json" };
import one from "../fixtures/yoga-class.json" with { type: "json" };
import list from "../fixtures/yoga-classes.json" with { type: "json" };
import teacherMe from "../fixtures/yoga-teacher-me.json" with { type: "json" };
import {
  CLIENT_KEY_PATTERN,
  YOGA_CLASS_ABOUT_MAX,
  YOGA_CLASS_LANGUAGES,
  YOGA_CLASS_LEVELS,
  YOGA_CLASS_LINK_BEFORE_MIN,
  YOGA_CLASS_LINK_MAX,
  YOGA_CLASS_MINUTES_MAX,
  YOGA_CLASS_MINUTES_MIN,
  YOGA_CLASS_SEATS_MAX,
  YOGA_CLASS_STATUSES,
  YOGA_CLASS_TITLE_MAX,
  type MyYogaClasses,
  type YogaClass,
  type YogaClassBookings,
  type YogaClasses,
  type YogaClassLanguage,
  type YogaClassLevel,
  type YogaClassRequest,
  type YogaClassStatus,
  type YogaTeacherMe,
} from "../src/index.ts";

// Yoga classes held by teachers (TASK-548, ADR-0432): the examples the
// app's tests read, shaped as yoga_classes.py answers; test_yoga_classes.py
// validates the same.
const level = (value: string): YogaClassLevel =>
  YOGA_CLASS_LEVELS.find((one) => one === value) ?? "gentle";
const language = (value: string): YogaClassLanguage =>
  YOGA_CLASS_LANGUAGES.find((one) => one === value) ?? "en";
const status = (value: string): YogaClassStatus =>
  YOGA_CLASS_STATUSES.find((one) => one === value) ?? "upcoming";

// The JSON fixtures read the enums as plain strings.
type Loose = Omit<YogaClass, "level" | "language" | "status"> & {
  level: string;
  language: string;
  status: string;
};

function lesson(json: Loose): YogaClass {
  return {
    ...json,
    level: level(json.level),
    language: language(json.language),
    status: status(json.status),
  };
}

const whole: YogaClass = lesson(one);
const page: YogaClasses = { classes: list.classes.map(lesson) };
const own: MyYogaClasses = {
  booked: mine.booked.map(lesson),
  teaching: (mine.teaching as Loose[]).map(lesson),
};
const me: YogaTeacherMe = teacherMe;
const all = [whole, ...page.classes, ...own.booked];

test("a class keeps the limits of the server", () => {
  for (const one of all) {
    assert.ok(one.title.length >= 1 && one.title.length <= YOGA_CLASS_TITLE_MAX);
    assert.ok((one.about ?? "").length <= YOGA_CLASS_ABOUT_MAX);
    assert.ok(one.minutes >= YOGA_CLASS_MINUTES_MIN);
    assert.ok(one.minutes <= YOGA_CLASS_MINUTES_MAX);
    assert.ok(one.seats >= 1 && one.seats <= YOGA_CLASS_SEATS_MAX);
    assert.ok(YOGA_CLASS_LEVELS.includes(one.level));
    assert.ok(YOGA_CLASS_LANGUAGES.includes(one.language));
    assert.ok(YOGA_CLASS_STATUSES.includes(one.status));
  }
});

test("the seats left are the seats not booked", () => {
  for (const one of all) {
    assert.equal(one.seats_left, Math.max(0, one.seats - one.booked));
  }
});

test("times are in UTC and the link opens 15 minutes before the start", () => {
  for (const one of all) {
    assert.match(one.starts_at, /Z$/);
    assert.match(one.link_opens_at, /Z$/);
    const before = Date.parse(one.starts_at) - Date.parse(one.link_opens_at);
    assert.equal(before, YOGA_CLASS_LINK_BEFORE_MIN * 60_000);
  }
});

test("the link is https and only for who booked a class not cancelled", () => {
  for (const one of all) {
    if (one.link === null) {
      continue;
    }
    assert.match(one.link, /^https:\/\/\S+$/);
    assert.ok(one.link.length <= YOGA_CLASS_LINK_MAX);
    assert.ok(one.i_booked || one.mine);
    assert.notEqual(one.status, "cancelled");
  }
  // Nobody of the list booked: no link there.
  assert.ok(page.classes.every((one) => one.link === null));
});

test("the teacher shows a name and a picture, never an e-mail", () => {
  for (const one of all) {
    assert.deepEqual(Object.keys(one.teacher).sort(), [
      "about",
      "photo",
      "photo_url",
      "public_id",
      "username",
    ]);
    assert.ok(!JSON.stringify(one).includes("@"));
  }
});

test("«Today» has the booked classes, a cancelled one too", () => {
  assert.ok(own.booked.every((one) => one.i_booked && !one.mine));
  assert.ok(own.booked.some((one) => one.status === "cancelled"));
  assert.deepEqual(own.teaching, []);
});

test("an account that is not a teacher says so", () => {
  assert.deepEqual(me, { teacher: false, about: null });
});

test("a teacher's request keeps the limits, with its offset", () => {
  const asked: YogaClassRequest = {
    ...request,
    level: level(request.level),
    language: language(request.language),
  };
  assert.ok(asked.title.length >= 1 && asked.title.length <= YOGA_CLASS_TITLE_MAX);
  assert.ok((asked.about ?? "").length <= YOGA_CLASS_ABOUT_MAX);
  assert.match(asked.starts_at, /[+-]\d\d:\d\d$/);
  assert.ok(asked.minutes >= YOGA_CLASS_MINUTES_MIN);
  assert.ok(asked.minutes <= YOGA_CLASS_MINUTES_MAX);
  assert.ok(asked.seats >= 1 && asked.seats <= YOGA_CLASS_SEATS_MAX);
  assert.match(asked.link, /^https:\/\/\S+$/);
  assert.match(asked.client_key ?? "", CLIENT_KEY_PATTERN);
  assert.ok(!("price" in asked));
});

test("who booked shows a name and a picture, never an e-mail", () => {
  const read: YogaClassBookings = bookings;
  assert.equal(read.total, read.people.length);
  for (const one of read.people) {
    assert.deepEqual(Object.keys(one).sort(), [
      "photo",
      "photo_url",
      "public_id",
      "username",
    ]);
  }
  assert.ok(!JSON.stringify(read).includes("@"));
});
