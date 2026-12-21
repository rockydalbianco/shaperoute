import list from "@shaperoute/shared-types/fixtures/yoga-classes.json";
import notTeacher from "@shaperoute/shared-types/fixtures/yoga-teacher-me.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { answers } from "../../account/testing";
import { Doors } from "../../sportmode/testing";
import { askedYogaClasses, closeYogaClasses, openYogaClasses } from "./yogaClassesDoor";
import { YogaClassesFromPushHost } from "./YogaClassesFromPush";

// The yoga classes a cancelled class's push asked for (TASK-574 part C2).

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const [first] = list.classes;
const plain = { status: 200, body: notTeacher };

async function show(fetchFn: jest.Mock) {
  await render(
    <Doors signedIn>
      <YogaClassesFromPushHost fetchFn={fetchFn as unknown as typeof fetch} />
    </Doors>,
  );
  await act(async () => {});
}

afterEach(() => {
  closeYogaClasses();
});

describe("the yoga classes from a push", () => {
  it("shows nothing and asks nothing until asked", async () => {
    const fetchFn = jest.fn();
    await show(fetchFn);
    expect(screen.queryByTestId("yoga-classes-from-push")).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("asked, it reads the classes again and lists them", async () => {
    const fetchFn = answers({ status: 200, body: list }, plain);
    await show(fetchFn);
    await act(async () => {
      openYogaClasses();
    });
    expect(screen.getByTestId("yoga-classes-from-push")).toBeOnTheScreen();
    expect(String(fetchFn.mock.calls[0][0])).toBe("http://api/yoga-classes");
    expect(screen.getByRole("header", { name: "Live classes" })).toBeOnTheScreen();
    expect(screen.getByTestId(`yoga-class-${first.id}`)).toBeOnTheScreen();
  });

  it("closed, it goes and the request is no longer wanted", async () => {
    await show(answers({ status: 200, body: list }, plain));
    await act(async () => {
      openYogaClasses();
    });
    await fireEvent.press(screen.getByTestId("yoga-classes-close"));
    expect(askedYogaClasses()).toBeNull();
    expect(screen.queryByTestId("yoga-classes-from-push")).toBeNull();
  });
});
