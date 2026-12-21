import one from "@shaperoute/shared-types/fixtures/yoga-class.json";
import list from "@shaperoute/shared-types/fixtures/yoga-classes.json";
import notTeacher from "@shaperoute/shared-types/fixtures/yoga-teacher-me.json";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { answers, apiError } from "../../account/testing";
import { whenLabel } from "../../groupRuns/GroupRunsRow";
import { Doors } from "../../sportmode/testing";
import { ClassesList } from "./ClassesList";

// «Classes» on «Practice» (TASK-548 part B, ADR-0432): the free live
// classes of the teachers MuW approved.

const [first, second] = list.classes;
/** Asked after the list: whether this account may publish. */
const plain = { status: 200, body: notTeacher };
const teacher = { status: 200, body: { teacher: true, about: "Hatha since 2012." } };

async function show(fetchFn: jest.Mock, signedIn = true) {
  await render(
    <Doors signedIn={signedIn}>
      <ClassesList fetchFn={fetchFn as unknown as typeof fetch} />
    </Doors>,
  );
  await act(async () => {});
}

describe("«Classes»", () => {
  it("lists the classes to come with the seats left", async () => {
    const fetchFn = answers({ status: 200, body: list }, plain);
    await show(fetchFn);
    expect(String(fetchFn.mock.calls[0][0])).toBe("http://api/yoga-classes");
    expect(String(fetchFn.mock.calls[1][0])).toBe("http://api/me/yoga-teacher");
    expect(screen.queryByTestId("yoga-classes-new")).toBeNull();
    expect(screen.getByRole("header", { name: "Live classes" })).toBeOnTheScreen();
    expect(screen.getByText("Live classes are for adults (18+).")).toBeOnTheScreen();
    const morning = within(screen.getByTestId(`yoga-class-${first.id}`));
    expect(morning.getByText("Free class")).toBeOnTheScreen();
    expect(morning.getByText("Morning flow")).toBeOnTheScreen();
    expect(morning.getByText(whenLabel(first.starts_at))).toBeOnTheScreen();
    expect(morning.getByText("With ada_yoga")).toBeOnTheScreen();
    expect(morning.getByText("60 min · Gentle · Italiano")).toBeOnTheScreen();
    expect(morning.getByText("5 of 8 seats left")).toBeOnTheScreen();
    expect(morning.queryByText("Booked")).toBeNull();
    const hips = within(screen.getByTestId(`yoga-class-${second.id}`));
    expect(hips.getByText("45 min · Moderate · English")).toBeOnTheScreen();
    expect(hips.getByText("Class full")).toBeOnTheScreen();
  });

  it("says when there is no class yet", async () => {
    await show(answers({ status: 200, body: { classes: [] } }, plain));
    expect(screen.getByText("No classes yet")).toBeOnTheScreen();
  });

  it("signed out asks nothing and says to log in", async () => {
    const fetchFn = jest.fn();
    await show(fetchFn, false);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(screen.getByTestId("yoga-classes-signed-out")).toHaveTextContent(
      "Log in to book a live class.",
    );
    expect(screen.queryByText("No classes yet")).toBeNull();
  });

  it("an API that cannot answer says so, and no empty list", async () => {
    await show(answers({ status: 500, body: apiError("internal_error") }));
    expect(screen.getByTestId("yoga-classes-problem")).toBeOnTheScreen();
    expect(screen.queryByText("No classes yet")).toBeNull();
  });

  it("a touch opens the class's page; a seat booked there shows here", async () => {
    const after = { ...first, i_booked: true, booked: 4, seats_left: 4 };
    const fetchFn = answers(
      { status: 200, body: list },
      plain,
      { status: 200, body: first },
      { status: 204 },
      { status: 200, body: after },
    );
    await show(fetchFn);
    await act(async () => {
      fireEvent.press(screen.getByTestId(`yoga-class-${first.id}`));
    });
    expect(screen.getByTestId("yoga-class-page")).toBeOnTheScreen();
    await act(async () => {
      fireEvent.press(screen.getByTestId("yoga-class-book"));
    });
    await act(async () => {
      fireEvent.press(screen.getByTestId("yoga-class-close"));
    });
    expect(screen.queryByTestId("yoga-class-page")).toBeNull();
    const morning = within(screen.getByTestId(`yoga-class-${first.id}`));
    expect(morning.getByText("Booked")).toBeOnTheScreen();
    expect(morning.getByText("4 of 8 seats left")).toBeOnTheScreen();
  });

  it("a teacher has «New class», and the class published joins the list", async () => {
    const mine = {
      ...one,
      id: "0d9e8f7a-6b5c-4d3e-8f2a-1b0c9d8e7f65",
      title: "Sunset flow",
      starts_at: "2026-12-05T08:00:00Z",
      link_opens_at: "2026-12-05T07:45:00Z",
      i_booked: false,
      mine: true,
      booked: 0,
      seats_left: 8,
      link: null,
    };
    const fetchFn = answers({ status: 200, body: list }, teacher, {
      status: 201,
      body: mine,
    });
    await show(fetchFn);
    await act(async () => {
      fireEvent.press(screen.getByTestId("yoga-classes-new"));
    });
    expect(screen.getByRole("header", { name: "New class" })).toBeOnTheScreen();
    await act(async () => {
      fireEvent.changeText(screen.getByTestId("yoga-class-form-title"), "Sunset flow");
    });
    await act(async () => {
      fireEvent.changeText(
        screen.getByTestId("yoga-class-form-link"),
        "https://meet.example.com/sunset",
      );
    });
    await act(async () => {
      fireEvent.press(screen.getByTestId("yoga-class-form-send"));
    });
    expect(screen.queryByTestId("yoga-class-form")).toBeNull();
    const ids = screen
      .getAllByTestId(/^yoga-class-[0-9a-f]{8}-/)
      .map((card) => card.props.testID);
    expect(ids).toEqual([
      `yoga-class-${first.id}`,
      `yoga-class-${mine.id}`,
      `yoga-class-${second.id}`,
    ]);
  });
});
