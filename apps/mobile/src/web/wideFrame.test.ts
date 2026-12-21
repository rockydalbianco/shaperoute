import {
  cardColumns,
  isWide,
  RAIL_NARROW,
  RAIL_WIDE,
  READING_WIDTH,
  SIDE_MAX,
  SIDE_MIN,
  WIDE_FROM,
  wideLayout,
} from "./wideFrame";

describe("isWide", () => {
  it("starts at the threshold", () => {
    expect(isWide(WIDE_FROM - 1)).toBe(false);
    expect(isWide(WIDE_FROM)).toBe(true);
  });

  it("is false for a width that is no width", () => {
    expect(isWide(Number.NaN)).toBe(false);
    expect(isWide(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isWide(-1200)).toBe(false);
  });
});

describe("wideLayout below the threshold", () => {
  it("leaves the app as the phone shows it, whatever the shape", () => {
    for (const shape of ["list", "map", "card"] as const) {
      expect(wideLayout(shape, 899, true)).toEqual({
        wide: false,
        rail: 0,
        railWords: false,
        main: { left: 0, width: 899 },
        side: null,
        columns: 1,
      });
    }
  });

  it("gives no room to a width that is no width", () => {
    expect(wideLayout("list", Number.NaN).main).toEqual({ left: 0, width: 0 });
    expect(wideLayout("map", -5).main).toEqual({ left: 0, width: 0 });
  });
});

describe("the rail", () => {
  it("shows icons only until there is room for the words", () => {
    expect(wideLayout("card", 1199)).toMatchObject({
      rail: RAIL_NARROW,
      railWords: false,
    });
    expect(wideLayout("card", 1200)).toMatchObject({
      rail: RAIL_WIDE,
      railWords: true,
    });
  });
});

describe("a list", () => {
  it("stands in the middle of the room, as wide as is good to read", () => {
    expect(wideLayout("list", 900)).toMatchObject({
      main: { left: 146, width: READING_WIDTH },
      side: null,
    });
    expect(wideLayout("list", 1920)).toMatchObject({
      main: { left: 740, width: READING_WIDTH },
      side: null,
    });
  });

  it("makes room for the panel on the narrowest wide window", () => {
    expect(wideLayout("list", 900, true)).toMatchObject({
      main: { left: 72, width: 468 },
      side: { left: 540, width: SIDE_MIN },
    });
    expect(wideLayout("list", 1200, true)).toMatchObject({
      main: { left: 240, width: 600 },
      side: { left: 840, width: SIDE_MIN },
    });
  });

  it("keeps column and panel together in the middle of a large screen", () => {
    expect(wideLayout("list", 1920, true)).toMatchObject({
      main: { left: 500, width: READING_WIDTH },
      side: { left: 1180, width: SIDE_MAX },
    });
  });
});

describe("a map", () => {
  it("fills what the rail and the panel leave, up to the window's edge", () => {
    expect(wideLayout("map", 900)).toMatchObject({
      main: { left: 72, width: 468 },
      side: { left: 540, width: SIDE_MIN },
    });
    expect(wideLayout("map", 1920)).toMatchObject({
      main: { left: 240, width: 1200 },
      side: { left: 1440, width: SIDE_MAX },
    });
  });

  it("has its panel whether or not anything is open", () => {
    expect(wideLayout("map", 1440, false)).toEqual(wideLayout("map", 1440, true));
  });
});

describe("a card page", () => {
  it("takes the room it has, then stops growing and stays in the middle", () => {
    expect(wideLayout("card", 900)).toMatchObject({
      main: { left: 72, width: 828 },
      side: null,
      columns: 2,
    });
    expect(wideLayout("card", 1200)).toMatchObject({
      main: { left: 240, width: 960 },
      columns: 3,
    });
    expect(wideLayout("card", 1920)).toMatchObject({
      main: { left: 540, width: 1080 },
      columns: 3,
    });
  });
});

describe("every wide layout", () => {
  it("stays inside the window, parts side by side and never over the rail", () => {
    for (let width = WIDE_FROM; width <= 3840; width += 37) {
      for (const shape of ["list", "map", "card"] as const) {
        for (const sideOpen of [false, true]) {
          const { rail, main, side } = wideLayout(shape, width, sideOpen);
          expect(main.left).toBeGreaterThanOrEqual(rail);
          expect(main.width).toBeGreaterThan(0);
          const end = side === null ? main.left + main.width : side.left + side.width;
          expect(end).toBeLessThanOrEqual(width);
          if (side !== null) {
            expect(side.left).toBe(main.left + main.width);
            expect(side.width).toBeGreaterThanOrEqual(SIDE_MIN);
            expect(side.width).toBeLessThanOrEqual(SIDE_MAX);
          }
        }
      }
    }
  });
});

describe("cardColumns", () => {
  it("fits as many columns as have their least width, three at most", () => {
    expect(cardColumns(0)).toBe(1);
    expect(cardColumns(319)).toBe(1);
    expect(cardColumns(640)).toBe(2);
    expect(cardColumns(959)).toBe(2);
    expect(cardColumns(960)).toBe(3);
    expect(cardColumns(5000)).toBe(3);
    expect(cardColumns(Number.NaN)).toBe(1);
  });
});
