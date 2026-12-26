import { fireEvent, render, screen } from "@testing-library/react-native";

import { newPoolPost, type PoolPost } from "../pool/PoolPostForm";
import { TracklessPostForm } from "./TracklessPostForm";

// The form of the post of a workout with no route (TASK-672 part A2): the
// title and who sees it, the sport alone, no contest.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system");
jest.mock("react-native-view-shot");

function post(activity: PoolPost["choice"]["activity"]): PoolPost {
  const fresh = newPoolPost(null);
  return { ...fresh, choice: { ...fresh.choice, activity, visibility: "everyone" } };
}

test("the title typed goes into the choice", async () => {
  const onPost = jest.fn();
  await render(<TracklessPostForm post={post("gym")} onPost={onPost} />);
  await fireEvent.changeText(screen.getByLabelText("Title"), "Legs");
  expect(onPost).toHaveBeenLastCalledWith(
    expect.objectContaining({ choice: expect.objectContaining({ title: "Legs" }) }),
  );
});

test.each(["gym", "yoga", "stretching", "swimming"] as const)(
  "a %s post offers its own sport alone",
  async (activity) => {
    await render(<TracklessPostForm post={post(activity)} onPost={jest.fn()} />);
    expect(screen.queryByRole("radio", { name: "Run" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Run" })).toBeNull();
  },
);
