import type { YogaClass } from "@shaperoute/shared-types";
import bookings from "@shaperoute/shared-types/fixtures/yoga-class-bookings.json";
import one from "@shaperoute/shared-types/fixtures/yoga-class.json";
import list from "@shaperoute/shared-types/fixtures/yoga-classes.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, Linking } from "react-native";

import { apiError } from "../../account/testing";
import { whenLabel } from "../../groupRuns/GroupRunsRow";
import { Doors } from "../../sportmode/testing";
import { ClassPage, classLine, seatsLine, teacherLine } from "./ClassPage";

// The page of a live yoga class (TASK-548 part B, ADR-0432): «Book»,
// «Cancel booking», «Join» from 15 minutes before the start.

const booked = one as YogaClass;
/** The first of the list: not booked, no link, seats left. */
const open = list.classes[0] as YogaClass;
const full = list.classes[1] as YogaClass;

type Answer = { status: number; body?: unknown };

/** A fake API: each method and path answers the next of its list. */
function api(routes: Record<string, Answer[]>) {
  return jest.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${url.replace("http://api", "")}`;
    const next = routes[key]?.shift();
    if (next === undefined) {
      throw new Error(`Not asked here: ${key}`);
    }
    return next.body === undefined
      ? new Response(null, { status: next.status })
      : Response.json(next.body, { status: next.status });
  });
}

async function show(
  lesson: YogaClass,
  fetchFn: jest.Mock,
  { onChanged = jest.fn(), onClose = jest.fn() } = {},
) {
  await render(
    <Doors signedIn>
      <ClassPage
        lesson={lesson}
        onChanged={onChanged}
        onClose={onClose}
        fetchFn={fetchFn as unknown as typeof fetch}
      />
    </Doors>,
  );
  await act(async () => {});
}

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

describe("the lines of a class", () => {
  it("say how long, how hard, in which language, the seats, the teacher", () => {
    expect(classLine(booked)).toBe("60 min · Gentle · Italiano");
    expect(seatsLine(booked)).toBe("5 of 8 seats left");
    expect(seatsLine(full)).toBe("Class full");
    expect(teacherLine(booked)).toBe("With ada_yoga");
  });
});

describe("the page of a class", () => {
  it("shows the class, the teacher, the seats and the notes; reads it again", async () => {
    const fetchFn = api({
      [`GET /yoga-classes/${open.id}`]: [{ status: 200, body: open }],
    });
    const onChanged = jest.fn();
    await show(open, fetchFn, { onChanged });
    expect(screen.getByRole("header", { name: open.title })).toBeOnTheScreen();
    expect(screen.getByText("Free class")).toBeOnTheScreen();
    expect(screen.getByText(whenLabel(open.starts_at))).toBeOnTheScreen();
    expect(screen.getByText(`With ${open.teacher.username}`)).toBeOnTheScreen();
    expect(screen.getByTestId("yoga-class-seats")).toHaveTextContent(seatsLine(open));
    expect(
      screen.getByText(
        "The teacher runs this class on their own video call. MuW does not record it.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText("Live classes are for adults (18+).")).toBeOnTheScreen();
    expect(screen.queryByTestId("yoga-class-join")).toBeNull();
    expect(onChanged).toHaveBeenCalledWith(open);
  });

  it("«Book» takes a seat and reads the class again", async () => {
    const after = {
      ...open,
      i_booked: true,
      booked: open.booked + 1,
      seats_left: open.seats_left - 1,
    };
    const fetchFn = api({
      [`GET /yoga-classes/${open.id}`]: [
        { status: 200, body: open },
        { status: 200, body: after },
      ],
      [`PUT /yoga-classes/${open.id}/booking`]: [{ status: 204 }],
    });
    await show(open, fetchFn);
    await press("yoga-class-book");
    expect(screen.queryByTestId("yoga-class-book")).toBeNull();
    expect(screen.getByText("Booked")).toBeOnTheScreen();
    expect(
      screen.getByText("The link opens 15 minutes before the start"),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("yoga-class-seats")).toHaveTextContent(seatsLine(after));
  });

  it("the last seat gone meanwhile: «Class full», no «Book»", async () => {
    const gone = { ...open, booked: open.seats, seats_left: 0 };
    const fetchFn = api({
      [`GET /yoga-classes/${open.id}`]: [
        { status: 200, body: open },
        { status: 200, body: gone },
      ],
      [`PUT /yoga-classes/${open.id}/booking`]: [
        { status: 409, body: apiError("http_error", "The class is full.") },
      ],
    });
    await show(open, fetchFn);
    await press("yoga-class-book");
    expect(screen.getByTestId("yoga-class-problem")).toHaveTextContent("Class full");
    expect(screen.getByTestId("yoga-class-seats")).toHaveTextContent("Class full");
    expect(screen.queryByTestId("yoga-class-book")).toBeNull();
  });

  it("«Cancel booking» gives the seat back", async () => {
    const noLink = { ...booked, link: null };
    const back = { ...noLink, i_booked: false, booked: 2, seats_left: 6 };
    const fetchFn = api({
      [`GET /yoga-classes/${booked.id}`]: [
        { status: 200, body: noLink },
        { status: 200, body: back },
      ],
      [`DELETE /yoga-classes/${booked.id}/booking`]: [{ status: 204 }],
    });
    await show(noLink, fetchFn);
    await press("yoga-class-unbook");
    expect(screen.queryByTestId("yoga-class-booked")).toBeNull();
    expect(screen.getByTestId("yoga-class-book")).toBeOnTheScreen();
  });

  it("from 15 minutes before, «Join» opens the teacher's call", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    const fetchFn = api({
      [`GET /yoga-classes/${booked.id}`]: [{ status: 200, body: booked }],
    });
    await show(booked, fetchFn);
    expect(screen.getByText("Hatha since 2012.")).toBeOnTheScreen();
    expect(screen.queryByText("The link opens 15 minutes before the start")).toBeNull();
    await press("yoga-class-join");
    expect(openURL).toHaveBeenCalledWith("https://meet.example.com/ada-morning-flow");
    openURL.mockRestore();
  });

  it("a cancelled class says so, and has no «Book» nor «Join»", async () => {
    const cancelled = { ...open, status: "cancelled" as const };
    const fetchFn = api({
      [`GET /yoga-classes/${open.id}`]: [{ status: 200, body: cancelled }],
    });
    await show(cancelled, fetchFn);
    expect(screen.getByTestId("yoga-class-cancelled")).toHaveTextContent(
      "This class was cancelled",
    );
    expect(screen.queryByTestId("yoga-class-book")).toBeNull();
    expect(screen.queryByTestId("yoga-class-join")).toBeNull();
    expect(screen.queryByTestId("yoga-class-seats")).toBeNull();
  });

  it("the teacher's own class has no «Book»", async () => {
    const own = { ...open, mine: true };
    const fetchFn = api({
      [`GET /yoga-classes/${open.id}`]: [{ status: 200, body: own }],
    });
    await show(own, fetchFn);
    expect(screen.queryByTestId("yoga-class-book")).toBeNull();
  });

  it("«Close» closes it", async () => {
    const fetchFn = api({
      [`GET /yoga-classes/${open.id}`]: [{ status: 200, body: open }],
    });
    const onClose = jest.fn();
    await show(open, fetchFn, { onClose });
    await press("yoga-class-close");
    expect(onClose).toHaveBeenCalled();
  });
});

describe("the teacher's own class", () => {
  const own = { ...open, mine: true, booked: 3, seats_left: 5 };
  const classPath = `/yoga-classes/${own.id}`;

  it("shows who booked, by name, and no «Book»", async () => {
    const fetchFn = api({
      [`GET ${classPath}`]: [{ status: 200, body: own }],
      [`GET ${classPath}/bookings`]: [{ status: 200, body: bookings }],
    });
    await show(own, fetchFn);
    expect(screen.getByText("3 booked")).toBeOnTheScreen();
    for (const person of bookings.people) {
      expect(screen.getByText(person.username)).toBeOnTheScreen();
    }
    expect(screen.queryByTestId("yoga-class-book")).toBeNull();
    expect(screen.getByTestId("yoga-class-edit")).toBeOnTheScreen();
  });

  it("«Edit» opens the form and the page shows the class changed", async () => {
    const changed = { ...own, title: "Slow flow" };
    const fetchFn = api({
      [`GET ${classPath}`]: [{ status: 200, body: own }],
      [`GET ${classPath}/bookings`]: [
        { status: 200, body: bookings },
        { status: 200, body: bookings },
      ],
      [`PUT ${classPath}`]: [{ status: 200, body: changed }],
    });
    const onChanged = jest.fn();
    await show(own, fetchFn, { onChanged });
    await press("yoga-class-edit");
    expect(screen.getByTestId("yoga-class-form")).toBeOnTheScreen();
    await act(async () => {
      fireEvent.changeText(screen.getByTestId("yoga-class-form-title"), "Slow flow");
    });
    await press("yoga-class-form-send");
    expect(screen.queryByTestId("yoga-class-form")).toBeNull();
    expect(screen.getByRole("header", { name: "Slow flow" })).toBeOnTheScreen();
    expect(onChanged).toHaveBeenLastCalledWith(changed);
  });

  it("«Delete class» asks first, then cancels it for who booked", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const fetchFn = api({
      [`GET ${classPath}`]: [
        { status: 200, body: own },
        { status: 200, body: { ...own, status: "cancelled" } },
      ],
      [`GET ${classPath}/bookings`]: [{ status: 200, body: bookings }],
      [`DELETE ${classPath}`]: [{ status: 204 }],
    });
    await show(own, fetchFn);
    await press("yoga-class-delete");
    expect(fetchFn.mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(
      false,
    );
    const [title, message, buttons] = alert.mock.calls[0];
    expect([title, message]).toEqual(["Delete class", own.title]);
    const sure = buttons?.find((button) => button.text === "Delete class");
    await act(async () => {
      sure?.onPress?.();
    });
    expect(screen.getByTestId("yoga-class-cancelled")).toBeOnTheScreen();
    expect(screen.queryByTestId("yoga-class-delete")).toBeNull();
    expect(screen.queryByTestId("yoga-class-edit")).toBeNull();
    alert.mockRestore();
  });
});
