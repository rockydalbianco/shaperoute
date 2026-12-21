import mine from "@shaperoute/shared-types/fixtures/my-yoga-classes.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";

import { answers } from "../../account/testing";
import { Doors } from "../../sportmode/testing";
import { YourClass } from "./YourClass";

// «Your class» on «Today» (TASK-548 part B, ADR-0432): the nearest live
// class booked, with «Join» from 15 minutes before the start.

const [morning, evening] = mine.booked;

async function show(fetchFn: jest.Mock, signedIn = true) {
  await render(
    <Doors signedIn={signedIn}>
      <YourClass fetchFn={fetchFn as unknown as typeof fetch} />
    </Doors>,
  );
  await act(async () => {});
}

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

describe("«Your class»", () => {
  it("shows the nearest class booked with «Join» when the link is open", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    const fetchFn = answers({ status: 200, body: mine });
    await show(fetchFn);
    expect(String(fetchFn.mock.calls[0][0])).toBe("http://api/me/yoga-classes");
    expect(screen.getByText("Your class")).toBeOnTheScreen();
    expect(screen.getByText("Morning flow")).toBeOnTheScreen();
    await press("yoga-your-class-join");
    expect(openURL).toHaveBeenCalledWith(morning.link);
    openURL.mockRestore();
  });

  it("before the link opens, says when it does", async () => {
    await show(
      answers({ status: 200, body: { ...mine, booked: [{ ...morning, link: null }] } }),
    );
    expect(screen.queryByTestId("yoga-your-class-join")).toBeNull();
    expect(
      screen.getByText("The link opens 15 minutes before the start"),
    ).toBeOnTheScreen();
  });

  it("a cancelled class says so", async () => {
    await show(answers({ status: 200, body: { ...mine, booked: [evening] } }));
    expect(screen.getByText("Evening yin")).toBeOnTheScreen();
    expect(screen.getByText("This class was cancelled")).toBeOnTheScreen();
    expect(screen.queryByTestId("yoga-your-class-join")).toBeNull();
  });

  it("shows nothing with no class booked, signed out, or an API that fails", async () => {
    await show(answers({ status: 200, body: { booked: [], teaching: [] } }));
    expect(screen.queryByTestId("yoga-your-class")).toBeNull();
    await screen.unmount();
    const fetchFn = jest.fn();
    await show(fetchFn, false);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(screen.queryByTestId("yoga-your-class")).toBeNull();
    await screen.unmount();
    await show(answers({ status: 404 }));
    expect(screen.queryByTestId("yoga-your-class")).toBeNull();
  });

  it("opens the class's page; a seat given back there leaves «Today» on close", async () => {
    const noLink = { ...morning, link: null };
    const back = { ...noLink, i_booked: false, booked: 2, seats_left: 6 };
    const fetchFn = answers(
      { status: 200, body: { ...mine, booked: [noLink] } },
      { status: 200, body: noLink },
      { status: 204 },
      { status: 200, body: back },
    );
    await show(fetchFn);
    await press("yoga-your-class-see");
    expect(screen.getByTestId("yoga-class-page")).toBeOnTheScreen();
    await press("yoga-class-unbook");
    await press("yoga-class-close");
    expect(screen.queryByTestId("yoga-your-class")).toBeNull();
  });
});
