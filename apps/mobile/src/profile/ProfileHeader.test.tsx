import { fireEvent, render, screen } from "@testing-library/react-native";

import { type PhotoButton, ProfileHeader } from "./ProfileHeader";

// Contests on, as before TASK-578 turned them off (contestsOn.ts): these
// tests say what a contest shows. Off is in contest/contestsOff.test.tsx.
jest.mock("../contest/contestsOn", () => ({ CONTESTS_ON: true }));

async function show(photoButton?: PhotoButton) {
  await render(
    <ProfileHeader
      username="runner_42"
      bio=""
      photo={null}
      detail="3 drawings"
      photoButton={photoButton}
    />,
  );
}

test("another's profile: the circle has no «+» and takes no tap", async () => {
  await show();
  expect(screen.getByText("R")).toBeOnTheScreen();
  expect(screen.queryByTestId("photo-plus")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});

test("one's own: the circle is «Profile picture» with a «+», and a tap asks for the ways", async () => {
  const onPress = jest.fn();
  await show({ open: false, busy: false, onPress });
  const circle = screen.getByRole("button", { name: "Profile picture" });
  expect(screen.getByTestId("photo-plus")).toHaveTextContent("+");
  expect(circle).not.toBeExpanded();
  expect(circle).toBeEnabled();
  await fireEvent.press(circle);
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("open, the circle says so; busy, it takes no tap", async () => {
  const onPress = jest.fn();
  await show({ open: true, busy: false, onPress });
  expect(screen.getByRole("button", { name: "Profile picture" })).toBeExpanded();

  await show({ open: false, busy: true, onPress });
  const circle = screen.getByRole("button", { name: "Profile picture" });
  expect(circle).toBeDisabled();
  await fireEvent.press(circle);
  expect(onPress).not.toHaveBeenCalled();
});

test("who won a contest has the «Winner» badge under the name; the others none", async () => {
  await render(
    <ProfileHeader
      username="runner_42"
      bio=""
      photo={null}
      detail="3 drawings"
      winner
    />,
  );
  expect(screen.getByLabelText("Winner")).toBeOnTheScreen();
  expect(screen.getByTestId("winner-badge")).toHaveTextContent("🏆Winner");

  await show();
  expect(screen.queryByLabelText("Winner")).toBeNull();
});

test("the badges of the drawings follow «Winner»; on one's own too, only those earned", async () => {
  await render(
    <ProfileHeader
      username="runner_42"
      bio=""
      photo={null}
      detail="3 drawings"
      winner
      badges={["first_drawing"]}
    />,
  );
  expect(screen.getByTestId("badge-row")).toHaveTextContent("🏆Winner✏️First drawing");
  expect(screen.queryByTestId("badge-ten_drawings")).toBeNull();

  await render(
    <ProfileHeader
      username="runner_42"
      bio=""
      photo={null}
      detail="me@example.com"
      photoButton={{ open: false, busy: false, onPress: jest.fn() }}
      badges={["first_drawing"]}
    />,
  );
  // Those to earn are in «Badges» lower down (TASK-457), not under the name.
  expect(screen.getByTestId("badge-row")).toHaveTextContent("✏️First drawing");
  expect(screen.queryByLabelText(/Not earned yet/)).toBeNull();
});

describe("the picture at its address (TASK-556)", () => {
  const SOURCE = { uri: "http://api/users/p/photo?v=1&side=256", headers: {} };

  test("over the initial, which shows while it is read", async () => {
    await render(
      <ProfileHeader
        username="runner_42"
        bio=""
        photo={null}
        detail=""
        source={SOURCE}
      />,
    );
    expect(screen.getByTestId("profile-photo-over")).toHaveProp("source", SOURCE);
    expect(screen.getByText("R")).toBeOnTheScreen();
  });

  test("one that does not come leaves the initial; a new address is tried", async () => {
    const { rerender } = await render(
      <ProfileHeader
        username="runner_42"
        bio=""
        photo={null}
        detail=""
        source={SOURCE}
      />,
    );
    await fireEvent(screen.getByTestId("profile-photo-over"), "error");
    expect(screen.queryByTestId("profile-photo-over")).toBeNull();
    expect(screen.getByText("R")).toBeOnTheScreen();
    const newer = { ...SOURCE, uri: "http://api/users/p/photo?v=2&side=256" };
    await rerender(
      <ProfileHeader
        username="runner_42"
        bio=""
        photo={null}
        detail=""
        source={newer}
      />,
    );
    expect(screen.getByTestId("profile-photo-over")).toHaveProp("source", newer);
  });

  test("left out, as on one's own «Profile»: nothing over", async () => {
    await show();
    expect(screen.queryByTestId("profile-photo-over")).toBeNull();
  });
});
