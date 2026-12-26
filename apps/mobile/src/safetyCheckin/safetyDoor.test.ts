import {
  closeSafetyContacts,
  openSafetyContacts,
  safetyContactsAsked,
} from "./safetyDoor";

// The way from a request touched to «Safety contacts» (TASK-597 part C1).

test("asked once, until the page is closed", () => {
  expect(safetyContactsAsked()).toBe(false);
  openSafetyContacts();
  expect(safetyContactsAsked()).toBe(true);
  closeSafetyContacts();
  expect(safetyContactsAsked()).toBe(false);
});
