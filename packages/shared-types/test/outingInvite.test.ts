import assert from "node:assert/strict";
import { test } from "node:test";

import example from "../fixtures/message-outing.json" with { type: "json" };
import asked from "../fixtures/outing-invite-request.json" with { type: "json" };
import {
  MESSAGE_ATTACHMENT_KINDS,
  MESSAGE_OUTING_KIND,
  type MessageAttachmentWithOuting,
  type OutingInviteRequest,
  READS_MESSAGE_OUTING,
} from "../src/index.ts";

// The same fixtures are checked by the API's test_group_run_invites.py
// (TASK-592 part E4, ADR-0456).

test("an outing is not among the kinds every app reads", () => {
  assert.ok(
    !(MESSAGE_ATTACHMENT_KINDS as readonly string[]).includes(MESSAGE_OUTING_KIND),
  );
  assert.equal(READS_MESSAGE_OUTING, "outing");
});

test("the example shows an outing's card, then one no longer there", () => {
  const [shown, gone] = example.messages.map(
    (m) => m.attachment as MessageAttachmentWithOuting,
  );
  assert.equal(shown.kind, MESSAGE_OUTING_KIND);
  assert.equal(shown.outing?.title, "Sunday walk by the lake");
  assert.equal(shown.outing?.i_am_going, false);
  assert.equal(gone.kind, MESSAGE_OUTING_KIND);
  assert.equal(gone.outing, null);
});

test("the request has a meeting point and a day", () => {
  const request = asked as unknown as OutingInviteRequest;
  assert.equal(request.meeting_point.length, 2);
  assert.ok(!Number.isNaN(Date.parse(request.starts_at)));
});
