import { type Mark, PADDLE_MARKS, paddleKindOf } from "./marks";
import { markFeatures } from "./marksMapData";

const MARK: Mark = {
  id: "m1",
  sport: PADDLE_MARKS,
  point: [46.0098, 11.2817],
  accuracyM: 6,
  atMs: 1_766_500_000_000,
  kind: "beach",
  note: "Gravel",
};

test("a mark is a point in the map's order, with its id and its kind", () => {
  expect(markFeatures([MARK], paddleKindOf)).toEqual({
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { id: "m1", kind: "beach", approximate: false, accuracyM: 6 },
        geometry: { type: "Point", coordinates: [11.2817, 46.0098] },
      },
    ],
  });
});

test("the note stays in the app", () => {
  expect(JSON.stringify(markFeatures([MARK], paddleKindOf))).not.toContain("Gravel");
});

test("a mark of a poor fix is drawn as approximate", () => {
  const [feature] = markFeatures([{ ...MARK, accuracyM: 60 }], paddleKindOf).features;
  expect(feature.properties).toMatchObject({ approximate: true, accuracyM: 60 });
});

test("the kind is said by who shows the marks", () => {
  const [feature] = markFeatures(
    [{ ...MARK, sport: "fishing" }],
    () => "fish",
  ).features;
  expect(feature.properties.kind).toBe("fish");
});

test("no marks, no points", () => {
  expect(markFeatures([], paddleKindOf).features).toEqual([]);
});
