import assert from "node:assert/strict";
import { test } from "node:test";

import checkin from "../fixtures/safety-checkin.json" with { type: "json" };
import checkinOpen from "../fixtures/safety-checkin-open.json" with { type: "json" };
import armRequest from "../fixtures/safety-checkin-request.json" with { type: "json" };
import contactRequest from "../fixtures/safety-contact-request.json" with { type: "json" };
import contacts from "../fixtures/safety-contacts.json" with { type: "json" };
import view from "../fixtures/safety-live-view.json" with { type: "json" };
import pushData from "../fixtures/safety-push-data.json" with { type: "json" };
import requests from "../fixtures/safety-requests.json" with { type: "json" };
import {
  LIVE_PAUSED_UPDATE_EVERY_S,
  LIVE_UPDATE_EVERY_S,
  SAFETY_ALERT_PREFIX,
  SAFETY_ANSWER_WITHIN_S,
  SAFETY_CHECKIN_OPEN,
  SAFETY_CHECKIN_STATES,
  SAFETY_CONTACTS_MAX,
  SAFETY_SAVED_CONTACTS_MAX,
  SAFETY_STILL_AFTER_S,
  type SafetyCheckin,
  type SafetyCheckinOpen,
  type SafetyCheckinRequest,
  type SafetyContactRequest,
  SAFETY_CONTACT_STATES,
  type SafetyContacts,
  type SafetyLiveView,
  type SafetyPushData,
  type SafetyRequests,
} from "../src/index.ts";

// The same fixtures are checked by the API's test_safety_checkins.py
// (TASK-597, ADR-0463).

test("a contact is a person on MuW or an email address, never both", () => {
  const body = contacts as SafetyContacts;
  assert.ok(body.contacts.length <= SAFETY_SAVED_CONTACTS_MAX);
  for (const contact of body.contacts) {
    assert.ok((contact.person === null) !== (contact.email === null));
  }
  const request = contactRequest as SafetyContactRequest;
  assert.ok("email" in request && !("public_id" in request));
});

test("a contact that stopped the emails says so, and older answers mean ok", () => {
  const states = (contacts as SafetyContacts).contacts.map((c) => c.state ?? "ok");
  for (const state of states) assert.ok(SAFETY_CONTACT_STATES.includes(state));
  const stopped = (contacts as SafetyContacts).contacts.filter(
    (c) => c.state === "stopped",
  );
  assert.equal(stopped.length, 1);
  const pending = (contacts as SafetyContacts).contacts.filter(
    (c) => c.state === "pending",
  );
  assert.equal(pending.length, 1);
  assert.equal(stopped[0]?.person, null);
  // Only a person leaves: an address stops the emails.
  const left = (contacts as SafetyContacts).contacts.filter((c) => c.state === "left");
  assert.equal(left.length, 1);
  assert.equal(left[0]?.email, null);
});

test("a check-in still open says which share it is on", () => {
  const body = checkinOpen as SafetyCheckinOpen;
  assert.equal(body.error.code, SAFETY_CHECKIN_OPEN);
  assert.match(body.error.share_id, /^[0-9a-f-]{36}$/);
});

test("the example check-in is armed with the contacts it was given", () => {
  const request = armRequest as SafetyCheckinRequest;
  assert.ok(request.contacts.length >= 1);
  assert.ok(request.contacts.length <= SAFETY_CONTACTS_MAX);
  assert.ok(Math.abs(request.utc_offset_min) <= 14 * 60);
  const body = checkin as SafetyCheckin;
  assert.ok((SAFETY_CHECKIN_STATES as readonly string[]).includes(body.state));
  assert.equal(body.state, "armed");
  assert.equal(body.back_by, request.back_by);
  assert.equal(body.contacts.length, request.contacts.length);
  assert.deepEqual(
    body.contacts.map((contact) => contact.id),
    ["1", "2"],
  );
});

test("the contacts' page has the live and why they were warned", () => {
  const body = view as SafetyLiveView;
  assert.equal(body.live.status, "live");
  assert.ok(body.alert !== null);
  assert.ok(["late", "still"].includes(body.alert.reason));
  // Never a contact or an address on the page.
  assert.ok(!JSON.stringify(body).includes("@"));
});

test("a push opens the share", () => {
  const data = pushData as SafetyPushData;
  const kinds = ["safety_check", "safety_alert", "safety_ok", "safety_no_contacts"];
  assert.ok(kinds.includes(data.kind));
  assert.match(data.share_id, /^[0-9a-f-]{36}$/);
});

test("the waits hold together", () => {
  // A phone speaks many times within the stillness counted, even paused.
  assert.ok(SAFETY_STILL_AFTER_S > 10 * LIVE_PAUSED_UPDATE_EVERY_S);
  assert.ok(SAFETY_STILL_AFTER_S > 10 * LIVE_UPDATE_EVERY_S);
  assert.ok(SAFETY_ANSWER_WITHIN_S < SAFETY_STILL_AFTER_S);
  // The token of a live link never has a dot: the prefix tells them apart.
  assert.ok(SAFETY_ALERT_PREFIX.endsWith("."));
});

test("a request names who asked, and when", () => {
  const body = requests as SafetyRequests;
  assert.ok(body.requests.length > 0 && body.accepted.length > 0);
  for (const request of [...body.requests, ...body.accepted]) {
    assert.ok(request.person.username);
    assert.ok(Date.parse(request.asked_at) > 0);
  }
});
