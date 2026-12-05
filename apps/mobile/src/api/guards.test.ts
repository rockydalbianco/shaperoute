import {
  isArrayOf,
  isFiniteNumber,
  isNonNegativeNumber,
  isNullable,
  isRecord,
  isString,
} from "./guards";

describe("isRecord", () => {
  it("accepts plain objects", () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord({ id: 1 })).toBe(true);
  });

  it("rejects arrays, null and everything else", () => {
    expect(isRecord([])).toBe(false);
    expect(isRecord([{ id: 1 }])).toBe(false);
    expect(isRecord(null)).toBe(false);
    expect(isRecord(undefined)).toBe(false);
    expect(isRecord("{}")).toBe(false);
    expect(isRecord(1)).toBe(false);
  });
});

describe("isString", () => {
  it("accepts only strings", () => {
    expect(isString("")).toBe(true);
    expect(isString("a")).toBe(true);
    expect(isString(1)).toBe(false);
    expect(isString(null)).toBe(false);
  });
});

describe("isFiniteNumber", () => {
  it("accepts finite numbers, negatives and zero included", () => {
    expect(isFiniteNumber(0)).toBe(true);
    expect(isFiniteNumber(-3.5)).toBe(true);
    expect(isFiniteNumber(42)).toBe(true);
  });

  it("rejects NaN, infinities and numeric strings", () => {
    expect(isFiniteNumber(Number.NaN)).toBe(false);
    expect(isFiniteNumber(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isFiniteNumber(Number.NEGATIVE_INFINITY)).toBe(false);
    expect(isFiniteNumber("1")).toBe(false);
    expect(isFiniteNumber(null)).toBe(false);
  });
});

describe("isNonNegativeNumber", () => {
  it("accepts 0 and more, rejects negatives and NaN", () => {
    expect(isNonNegativeNumber(0)).toBe(true);
    expect(isNonNegativeNumber(12.5)).toBe(true);
    expect(isNonNegativeNumber(-0.1)).toBe(false);
    expect(isNonNegativeNumber(Number.NaN)).toBe(false);
    expect(isNonNegativeNumber(Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe("isNullable", () => {
  const isNumberOrNull = isNullable(isFiniteNumber);

  it("accepts null or what the guard accepts", () => {
    expect(isNumberOrNull(null)).toBe(true);
    expect(isNumberOrNull(3)).toBe(true);
  });

  it("rejects undefined and what the guard rejects", () => {
    expect(isNumberOrNull(undefined)).toBe(false);
    expect(isNumberOrNull(Number.NaN)).toBe(false);
    expect(isNumberOrNull("3")).toBe(false);
  });
});

describe("isArrayOf", () => {
  const isNumbers = isArrayOf(isFiniteNumber);

  it("accepts arrays whose every item passes, the empty one too", () => {
    expect(isNumbers([])).toBe(true);
    expect(isNumbers([1, 2, 3])).toBe(true);
  });

  it("rejects one bad item, non-arrays and array-like objects", () => {
    expect(isNumbers([1, Number.NaN])).toBe(false);
    expect(isNumbers([1, "2"])).toBe(false);
    expect(isNumbers({ 0: 1, length: 1 })).toBe(false);
    expect(isNumbers(null)).toBe(false);
  });

  it("composes with isRecord", () => {
    expect(isArrayOf(isRecord)([{ a: 1 }, {}])).toBe(true);
    expect(isArrayOf(isRecord)([{ a: 1 }, []])).toBe(false);
  });
});
