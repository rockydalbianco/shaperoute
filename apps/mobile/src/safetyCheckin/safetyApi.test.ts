import contactRequest from "@shaperoute/shared-types/fixtures/safety-contact-request.json";
import contacts from "@shaperoute/shared-types/fixtures/safety-contacts.json";
import requests from "@shaperoute/shared-types/fixtures/safety-requests.json";

import { answers, apiError } from "../account/testing";
import {
  addSafetyContact,
  answerSafetyRequest,
  EMAIL_STOPPED,
  fetchSafetyContacts,
  fetchSafetyRequests,
  inviteSafetyContact,
  isSafetyContact,
  isSafetyContacts,
  isSafetyRequests,
  removeSafetyContact,
  type SafetyApi,
  safetyProblem,
  stateOf,
} from "./safetyApi";
import { SAFETY_CHECKIN_ON } from "./safetyCheckinOn";

// The requests of the safety contacts (TASK-597 part C1, ADR-0463): what
// the app reads of the API's answers and what it sends.

const ID = "5a1e2b3c-4d5e-4f60-8a7b-9c0d1e2f3a4b";

function api(fetchFn: jest.Mock): SafetyApi {
  return {
    baseUrl: "http://api",
    token: "the-token",
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
}

function call(fetchFn: jest.Mock) {
  const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
  expect(init.headers).toMatchObject({ Authorization: "Bearer the-token" });
  return [init.method, url];
}

test("the check-in stays off in the app until it is turned on (part D)", () => {
  expect(SAFETY_CHECKIN_ON).toBe(false);
});

test("the examples of the API are what the app reads", () => {
  expect(isSafetyContacts(contacts)).toBe(true);
  expect(isSafetyRequests(requests)).toBe(true);
  expect(contacts.contacts.map((one) => isSafetyContact(one))).not.toContain(false);
});

test("a contact is a person or an address, with a state the app knows", () => {
  const [member, address] = contacts.contacts;
  expect(isSafetyContact({ ...member, person: null })).toBe(false);
  expect(isSafetyContact({ ...address, email: null })).toBe(false);
  expect(isSafetyContact({ ...member, email: "a@example.com" })).toBe(false);
  expect(isSafetyContact({ ...member, state: "declined" })).toBe(false);
  expect(isSafetyContacts([])).toBe(false);
  expect(isSafetyRequests({ requests: [] })).toBe(false);
});

test("a contact without a state, from an older server, is one to count on", () => {
  const { state: _state, ...old } = contacts.contacts[1];
  expect(isSafetyContact(old)).toBe(true);
  expect(isSafetyContact(old) && stateOf(old)).toBe("ok");
});

test("the two lists are read with the token", async () => {
  const first = answers({ status: 200, body: contacts });
  expect(await fetchSafetyContacts(api(first))).toEqual({
    kind: "ok",
    value: contacts,
  });
  expect(call(first)).toEqual(["GET", "http://api/me/safety-contacts"]);

  const second = answers({ status: 200, body: requests });
  expect(await fetchSafetyRequests(api(second))).toEqual({
    kind: "ok",
    value: requests,
  });
  expect(call(second)).toEqual(["GET", "http://api/me/safety-requests"]);
});

test("adding sends the example of the API", async () => {
  const fetchFn = answers({ status: 201, body: contacts.contacts[1] });
  const outcome = await addSafetyContact(api(fetchFn), contactRequest);
  expect(outcome).toEqual({ kind: "ok", value: contacts.contacts[1] });
  expect(call(fetchFn)).toEqual(["POST", "http://api/me/safety-contacts"]);
  expect(JSON.parse(fetchFn.mock.calls[0][1]?.body as string)).toEqual(contactRequest);
});

test("removing, inviting and answering want an empty answer", async () => {
  const done = { kind: "ok", value: null };
  const removed = answers({ status: 204 });
  expect(await removeSafetyContact(api(removed), ID)).toEqual(done);
  expect(call(removed)).toEqual(["DELETE", `http://api/me/safety-contacts/${ID}`]);

  const invited = answers({ status: 204 });
  expect(await inviteSafetyContact(api(invited), ID)).toEqual(done);
  expect(call(invited)).toEqual(["POST", `http://api/me/safety-contacts/${ID}/invite`]);

  for (const said of ["accept", "decline"] as const) {
    const answered = answers({ status: 204 });
    expect(await answerSafetyRequest(api(answered), ID, said)).toEqual(done);
    expect(call(answered)).toEqual([
      "POST",
      `http://api/me/safety-requests/${ID}/${said}`,
    ]);
  }
});

test("an address that wants no emails is said in the page's words", async () => {
  const fetchFn = answers({
    status: 422,
    body: apiError("invalid_request", EMAIL_STOPPED),
  });
  const outcome = await addSafetyContact(api(fetchFn), contactRequest);
  if (outcome.kind === "ok") {
    throw new Error("not refused");
  }
  expect(safetyProblem(outcome)).toBe("No longer gets MuW emails");
  expect(safetyProblem({ kind: "unreachable", url: "http://api" })).not.toBe(
    "No longer gets MuW emails",
  );
});
