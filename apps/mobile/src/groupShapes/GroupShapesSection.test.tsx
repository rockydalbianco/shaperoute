/**
 * «Group shape» on a group's page (TASK-602 part B): the shape going or as
 * far as it got, «New group shape» when none is going, nothing from an API
 * of before.
 */
import type { GroupShapeCard } from "@shaperoute/shared-types";
import shapes from "@shaperoute/shared-types/fixtures/group-shapes.json";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { fakeApi, SignedIn } from "../groups/testing";
import { cardStatus, GroupShapesSection, shownShape } from "./GroupShapesSection";

const CARD = shapes.shapes[0] as unknown as GroupShapeCard;
const GROUP = "1d2c3b4a-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const LIST = `GET /groups/${GROUP}/shapes`;

test("the newest shape not cancelled is the one shown", () => {
  const cancelled = { ...CARD, id: "x", status: "cancelled" as const };
  expect(shownShape([cancelled, CARD])).toBe(CARD);
  expect(shownShape([cancelled])).toBeNull();
  expect(cardStatus({ ...CARD, status: "done" })).toBe("Done together");
  expect(cardStatus({ ...CARD, status: "over", pieces_done: 2, pieces: 5 })).toBe(
    "Time is up: 2 of 5 pieces drawn.",
  );
});

async function shown(fetchFn: typeof fetch) {
  const onOpen = jest.fn();
  await render(
    <SignedIn>
      <GroupShapesSection
        groupId={GROUP}
        members={3}
        onOpen={onOpen}
        asked={0}
        fetchFn={fetchFn}
        apiKey={null}
      />
    </SignedIn>,
  );
  return onOpen;
}

test("a shape going: its card opens it, and no «New group shape»", async () => {
  const going = { shapes: [{ ...CARD, status: "going" }] };
  const { fetchFn } = fakeApi({ [LIST]: { status: 200, body: going } });
  const onOpen = await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId(`group-shape-card-${CARD.id}`));
  expect(onOpen).toHaveBeenCalledWith(CARD.id);
  expect(screen.getByText(CARD.title)).toBeTruthy();
  expect(screen.queryByTestId("group-new-shape")).toBeNull();
});

test("none going: «New group shape» under the last one", async () => {
  const { fetchFn } = fakeApi({
    [LIST]: { status: 200, body: { shapes: [{ ...CARD, status: "done" }] } },
  });
  await shown(fetchFn);
  expect(await screen.findByTestId("group-new-shape")).toBeTruthy();
  expect(screen.getByText("Done together")).toBeTruthy();
});

test("an API of before says 404: nothing shows", async () => {
  const { fetchFn, calls } = fakeApi({});
  await shown(fetchFn);
  await waitFor(() => expect(calls).toHaveLength(1));
  expect(screen.queryByTestId("group-shapes")).toBeNull();
  expect(screen.queryByTestId("group-new-shape")).toBeNull();
});
