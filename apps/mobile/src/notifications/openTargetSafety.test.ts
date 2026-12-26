/** The pushes of the safety check-in touched (TASK-597 part C1, ADR-0463):
 * a request opens «Safety contacts» in «Settings»; the warning and its end
 * open the live they are about. Switched off, a request opens nothing. */
import { closeSafetyContacts, safetyContactsAsked } from "../safetyCheckin/safetyDoor";
import { SAFETY_REQUEST_KIND, tapTarget } from "./notificationTap";
import { type Opens, openTarget } from "./openTarget";

const SHARE = "0b6f6d0e-6c1b-4f0e-9a51-7f3f0c9f2a11";

function opens(): Opens & { openSettings: jest.Mock; openLive: jest.Mock } {
  return {
    openDrawing: jest.fn(),
    openProfile: jest.fn(),
    openPlay: jest.fn(),
    openChallenge: jest.fn(),
    openSettings: jest.fn(),
    openLive: jest.fn(),
  };
}

afterEach(() => {
  closeSafetyContacts();
});

test("a request is «Safety contacts», whatever else the data carry", () => {
  expect(SAFETY_REQUEST_KIND).toBe("safety_request");
  expect(tapTarget({ kind: "safety_request" })).toEqual({ kind: "safety_contacts" });
  expect(tapTarget({ kind: "safety_request", public_id: SHARE })).toEqual({
    kind: "safety_contacts",
  });
});

test("the warning and its end are the live they are about, or nothing", () => {
  for (const kind of ["safety_alert", "safety_ok"]) {
    expect(tapTarget({ kind, share_id: SHARE })).toEqual({
      kind: "live",
      shareId: SHARE,
      plannedLiveId: null,
    });
    expect(tapTarget({ kind })).toBeNull();
    expect(tapTarget({ kind, share_id: "../me" })).toBeNull();
  }
});

test("switched on, a request opens «Settings» and asks for the page", () => {
  const all = opens();
  openTarget({ kind: "safety_contacts" }, all, true);
  expect(all.openSettings).toHaveBeenCalledTimes(1);
  expect(safetyContactsAsked()).toBe(true);
  expect(all.openPlay).not.toHaveBeenCalled();
});

test("switched off, as now, a request opens nothing", () => {
  const all = opens();
  openTarget({ kind: "safety_contacts" }, all);
  expect(all.openSettings).not.toHaveBeenCalled();
  expect(safetyContactsAsked()).toBe(false);
});
