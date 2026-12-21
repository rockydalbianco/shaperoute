import skiSeasonDays from "@shaperoute/shared-types/fixtures/ski-season-days.json";
import type { DrawingPhoto, SkiSeasonDay } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

import { dayLabel } from "../activities/activityText";
import { forgetNotes, saveNotes } from "../ski/dayNotesStore";
import { DrawingsContext, useDrawingsDoor } from "../social/drawingsDoor";
import { color } from "../theme/tokens";
import { saveUnitsChoice } from "../units/units";
import { dayTitle, SkiDayRow } from "./SkiDayRow";

// One day in «Days» (TASK-549 part D, ADR-0433): its numbers, its snow,
// «Not published», the first photos of its post.

const [paganella, kronplatz, noResort] = skiSeasonDays.days as [
  SkiSeasonDay,
  SkiSeasonDay,
  SkiSeasonDay,
];

function WithPhotos({ children }: { children: ReactNode }) {
  const door = useDrawingsDoor();
  return (
    <DrawingsContext.Provider
      value={{ ...door, photoSource: (photo: DrawingPhoto) => ({ uri: photo.url }) }}
    >
      {children}
    </DrawingsContext.Provider>
  );
}

beforeEach(() => saveUnitsChoice("km"));

test("the title: the day and its resort, or none", () => {
  expect(dayTitle(paganella)).toBe(
    `${dayLabel(paganella.started_at)} · Paganella, Area sciistica Andalo Fai della Paganella`,
  );
  expect(dayTitle(noResort)).toBe(`${dayLabel(noResort.started_at)} · No resort`);
});

test("a day with its parts: metres down, descents, top speed, time; its photos", async () => {
  const onOpen = jest.fn();
  await render(
    <WithPhotos>
      <SkiDayRow day={paganella} onOpen={onOpen} />
    </WithPhotos>,
  );
  expect(
    screen.getByText(
      `${(3250).toLocaleString()} m · Descents 14 · 70.9 km/h · 4 h 10 min`,
    ),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("ski-day-m3k9x2p4q7r1-notes")).toHaveTextContent("Groomed");
  const photos = screen.getByTestId("ski-day-m3k9x2p4q7r1-photos");
  expect(photos).toHaveTextContent("+2");
  const row = screen.getByTestId("ski-day-m3k9x2p4q7r1");
  expect(row.props.accessibilityLabel).toContain("5 photos");
  expect(
    StyleSheet.flatten(
      screen.getByTestId("ski-day-m3k9x2p4q7r1-square", { includeHiddenElements: true })
        .props.style,
    ),
  ).toMatchObject({ backgroundColor: color.sport.snow });
  await fireEvent.press(row);
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(onOpen).toHaveBeenCalledWith(paganella);
});

test("its photos are thumbnails; one that cannot be read asks for the photo itself", async () => {
  // TASK-557 part D: a 44 pt square needs no photo at 1080 px.
  function WithThumbs({ children }: { children: ReactNode }) {
    const door = useDrawingsDoor();
    return (
      <DrawingsContext.Provider
        value={{
          ...door,
          photoSource: (photo: DrawingPhoto) => ({ uri: photo.url }),
          thumbSource: (photo: DrawingPhoto) => ({ uri: `${photo.url}?size=thumb` }),
        }}
      >
        {children}
      </DrawingsContext.Provider>
    );
  }
  await render(
    <WithThumbs>
      <SkiDayRow day={paganella} />
    </WithThumbs>,
  );
  const [first] = paganella.post?.photos ?? [];
  const id = `ski-day-${paganella.key}-photo-${first.n}`;
  expect(screen.getByTestId(id).props.source).toEqual({
    uri: `${first.url}?size=thumb`,
  });
  await fireEvent(screen.getByTestId(id), "error");
  expect(screen.getByTestId(id).props.source).toEqual({ uri: first.url });
});

test("a day without a post: «Not published», no photos, it does not open", async () => {
  await render(<SkiDayRow day={kronplatz} />);
  expect(screen.getByTestId("ski-day-b8v2n6c4z1x5-notes")).toHaveTextContent(
    "Not published",
  );
  expect(screen.queryByTestId("ski-day-b8v2n6c4z1x5-photos")).toBeNull();
  expect(screen.getByTestId("ski-day-b8v2n6c4z1x5").props.accessibilityRole).toBe(
    "text",
  );
});

test("a day before its parts: the distance and the time; only for me is not published", async () => {
  await render(<SkiDayRow day={noResort} onOpen={jest.fn()} />);
  expect(screen.getByText("12.0 km · 2 h 30 min")).toBeOnTheScreen();
  expect(screen.getByTestId("ski-day-q1w2e3r4t5y6-notes")).toHaveTextContent(
    "Powder · Not published",
  );
});

// TASK-549 part E: the stars and «Après-ski», kept on this phone.

test("a day rated: its stars, «Après-ski» in its notes, both read aloud", async () => {
  forgetNotes();
  saveNotes(kronplatz.key, { rating: 4, apres: true });
  await render(<SkiDayRow day={kronplatz} />);
  expect(screen.getByTestId("ski-day-b8v2n6c4z1x5-stars")).toHaveTextContent("★★★★☆");
  expect(screen.getByTestId("ski-day-b8v2n6c4z1x5-notes")).toHaveTextContent(
    "Après-ski · Not published",
  );
  const label = screen.getByTestId("ski-day-b8v2n6c4z1x5").props.accessibilityLabel;
  expect(label).toContain("4 stars of 5");
  expect(label).toContain("Après-ski");
});

test("a day not rated: no stars", async () => {
  forgetNotes();
  await render(<SkiDayRow day={kronplatz} />);
  expect(screen.queryByTestId("ski-day-b8v2n6c4z1x5-stars")).toBeNull();
});
