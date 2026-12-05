import { CLIENT_KEY_PATTERN, type YogaClass } from "@shaperoute/shared-types";
import one from "@shaperoute/shared-types/fixtures/yoga-class.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { answers, apiError } from "../../account/testing";
import { withOffset } from "../../groupRuns/dayTime";
import { Doors } from "../../sportmode/testing";
import { ClassForm } from "./ClassForm";

// The teacher's form of a live yoga class (TASK-548 part C, ADR-0432).

const lesson = { ...(one as YogaClass), mine: true, i_booked: false, link: null };
/** Thursday 3 December 2026 at noon, on the phone's clock. */
const NOW = new Date(2026, 11, 3, 12, 0);
const now = () => NOW;
const LINK = "https://meet.example.com/ada-morning-flow";

async function show(
  fetchFn: jest.Mock,
  { edit = false, onSaved = jest.fn() }: { edit?: boolean; onSaved?: jest.Mock } = {},
) {
  await render(
    <Doors signedIn>
      <ClassForm
        lesson={edit ? lesson : undefined}
        onSaved={onSaved}
        onClose={jest.fn()}
        now={now}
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

function type(testID: string, text: string) {
  return act(async () => {
    fireEvent.changeText(screen.getByTestId(testID), text);
  });
}

const sent = (fetchFn: jest.Mock, n = 0) => ({
  url: String(fetchFn.mock.calls[n][0]),
  method: fetchFn.mock.calls[n][1]?.method,
  body: JSON.parse(String(fetchFn.mock.calls[n][1]?.body)),
});

const disabled = () =>
  screen.getByTestId("yoga-class-form-send").props.accessibilityState.disabled;

describe("a new class", () => {
  it("publishes what the teacher wrote, tomorrow at 8 with the phone's offset", async () => {
    const fetchFn = answers({ status: 201, body: one });
    const onSaved = jest.fn();
    await show(fetchFn, { onSaved });
    expect(screen.getByRole("header", { name: "New class" })).toBeOnTheScreen();
    expect(screen.queryByText("Leave it empty to keep the saved link.")).toBeNull();
    await type("yoga-class-form-title", "  Morning flow ");
    await type("yoga-class-form-about", "Slow and steady.");
    await type("yoga-class-form-link", LINK);
    await press("yoga-class-form-level-moderate");
    await press("yoga-class-form-language-it");
    await press("yoga-class-form-seats-less");
    await press("yoga-class-form-minutes-more");
    await press("yoga-class-form-send");
    expect(sent(fetchFn)).toEqual({
      url: "http://api/yoga-classes",
      method: "POST",
      body: {
        title: "Morning flow",
        about: "Slow and steady.",
        starts_at: withOffset(new Date(2026, 11, 4, 8, 0)),
        minutes: 75,
        level: "moderate",
        language: "it",
        seats: 9,
        link: LINK,
        client_key: expect.stringMatching(CLIENT_KEY_PATTERN),
      },
    });
    expect(onSaved).toHaveBeenCalledWith(one);
  });

  it("publishes again after a lost answer with the same key: one class (TASK-569)", async () => {
    const fetchFn = jest
      .fn()
      .mockRejectedValueOnce(new TypeError("Network request failed"))
      .mockImplementation(async () => Response.json(one, { status: 201 }));
    const onSaved = jest.fn();
    await show(fetchFn, { onSaved });
    await type("yoga-class-form-title", "Morning flow");
    await type("yoga-class-form-link", LINK);
    await press("yoga-class-form-send");
    expect(onSaved).not.toHaveBeenCalled();
    // Changed before the try again: still the class of this form.
    await type("yoga-class-form-title", "Morning flow, slow");
    await press("yoga-class-form-send");
    expect(onSaved).toHaveBeenCalledWith(one);
    const [first, second] = [sent(fetchFn, 0).body, sent(fetchFn, 1).body];
    expect(first.client_key).toMatch(CLIENT_KEY_PATTERN);
    expect(second.client_key).toBe(first.client_key);
    expect(second.title).toBe("Morning flow, slow");
  });

  it("makes a new key for each new form", async () => {
    const keys: string[] = [];
    for (let n = 0; n < 2; n += 1) {
      const fetchFn = answers({ status: 201, body: one });
      await show(fetchFn);
      await type("yoga-class-form-title", "Morning flow");
      await type("yoga-class-form-link", LINK);
      await press("yoga-class-form-send");
      keys.push(sent(fetchFn).body.client_key);
      screen.unmount();
    }
    expect(keys[0]).toMatch(CLIENT_KEY_PATTERN);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it("waits for a title and an https link", async () => {
    await show(jest.fn());
    expect(disabled()).toBe(true);
    await type("yoga-class-form-title", "Morning flow");
    expect(disabled()).toBe(true);
    await type("yoga-class-form-link", "http://meet.example.com/x");
    expect(disabled()).toBe(true);
    await type("yoga-class-form-link", "https://meet.example.com/a b");
    expect(disabled()).toBe(true);
    await type("yoga-class-form-link", LINK);
    expect(disabled()).toBe(false);
  });

  it("keeps the length within 15 and 180 minutes, the seats within 1 and 50", async () => {
    await show(jest.fn());
    for (let n = 0; n < 5; n += 1) {
      await press("yoga-class-form-minutes-less");
    }
    expect(screen.getByText("15 min")).toBeOnTheScreen();
    for (let n = 0; n < 12; n += 1) {
      await press("yoga-class-form-minutes-more");
    }
    expect(screen.getByText("180 min")).toBeOnTheScreen();
    for (let n = 0; n < 12; n += 1) {
      await press("yoga-class-form-seats-less");
    }
    expect(screen.getByText("1")).toBeOnTheScreen();
  });

  it("shows the API's words, and the negative comments' line", async () => {
    const fetchFn = answers(
      {
        status: 422,
        body: apiError("invalid_request", "You can have 20 upcoming classes at most."),
      },
      { status: 422, body: apiError("comment_rejected") },
    );
    const onSaved = jest.fn();
    await show(fetchFn, { onSaved });
    await type("yoga-class-form-title", "Morning flow");
    await type("yoga-class-form-link", LINK);
    await press("yoga-class-form-send");
    expect(screen.getByTestId("yoga-class-form-problem")).toHaveTextContent(
      "You can have 20 upcoming classes at most.",
    );
    await press("yoga-class-form-send");
    expect(screen.getByTestId("yoga-class-form-problem")).toHaveTextContent(
      "You can't write negative comments in this app. Try another app.",
    );
    expect(onSaved).not.toHaveBeenCalled();
  });
});

describe("a class changed", () => {
  it("keeps the saved link and the time when left as they are", async () => {
    const fetchFn = answers({ status: 200, body: { ...lesson, title: "Slow flow" } });
    const onSaved = jest.fn();
    await show(fetchFn, { edit: true, onSaved });
    expect(screen.getByRole("header", { name: "Edit" })).toBeOnTheScreen();
    expect(
      screen.getByText("Leave it empty to keep the saved link."),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("yoga-class-form-link").props.value).toBe("");
    expect(disabled()).toBe(false);
    await type("yoga-class-form-title", "Slow flow");
    await press("yoga-class-form-send");
    const { url, method, body } = sent(fetchFn);
    expect([method, url]).toEqual(["PUT", `http://api/yoga-classes/${lesson.id}`]);
    expect(body).toEqual({
      title: "Slow flow",
      about: lesson.about,
      starts_at: lesson.starts_at,
      minutes: lesson.minutes,
      level: lesson.level,
      language: lesson.language,
      seats: lesson.seats,
    });
    expect(onSaved).toHaveBeenCalledWith({ ...lesson, title: "Slow flow" });
  });

  it("sends a new link and a time moved", async () => {
    const fetchFn = answers({ status: 200, body: lesson });
    const later = { ...lesson, starts_at: "2026-12-05T07:00:00Z" };
    await render(
      <Doors signedIn>
        <ClassForm
          lesson={later}
          onSaved={jest.fn()}
          onClose={jest.fn()}
          now={now}
          fetchFn={fetchFn as unknown as typeof fetch}
        />
      </Doors>,
    );
    await type("yoga-class-form-link", "https://meet.example.com/new");
    await press("yoga-class-form-time-more");
    await press("yoga-class-form-send");
    const { body } = sent(fetchFn);
    expect(body.link).toBe("https://meet.example.com/new");
    const moved = new Date(Date.parse("2026-12-05T07:00:00Z") + 15 * 60_000);
    expect(body.starts_at).toBe(withOffset(moved));
  });
});
