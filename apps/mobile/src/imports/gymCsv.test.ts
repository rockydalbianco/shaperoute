import {
  cellNumber,
  csvRows,
  csvTable,
  isoLocalMs,
  localMs,
  separatorOf,
  setOfNumbers,
  tidyName,
  utf8Text,
} from "./gymCsv";

function bytesOf(text: string): Uint8Array {
  return new Uint8Array(Buffer.from(text, "utf8"));
}

describe("utf8Text", () => {
  it("reads UTF-8, the byte order mark left out", () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...bytesOf("Bankdrücken 💪")]);
    expect(utf8Text(bytes)).toBe("Bankdrücken 💪");
  });

  it("reads a byte that is no UTF-8 as Latin-1", () => {
    expect(utf8Text(new Uint8Array([0x42, 0xfc, 0x63]))).toBe("Büc");
  });

  it("reads a long file whole", () => {
    const text = "a,b\n".repeat(10_000);
    expect(utf8Text(bytesOf(text))).toBe(text);
  });
});

describe("separatorOf", () => {
  it("is «;» when the header has more of them", () => {
    expect(separatorOf('"Date";"Workout Name";"Exercise, Name"\n1;2;3')).toBe(";");
  });

  it("is «,» otherwise", () => {
    expect(separatorOf("Date,Workout Name,Exercise Name\n")).toBe(",");
    expect(separatorOf("")).toBe(",");
  });
});

describe("csvRows", () => {
  it("reads quotes, doubled quotes and line breaks inside them", () => {
    const text = 'a,"b, c","say ""hi"""\r\n1,"two\nlines",3\n\n';
    expect(csvRows(text)).toEqual([
      ["a", "b, c", 'say "hi"'],
      ["1", "two\nlines", "3"],
    ]);
  });

  it("keeps empty cells and a last line without a break", () => {
    expect(csvRows("a,,c\n1,2,")).toEqual([
      ["a", "", "c"],
      ["1", "2", ""],
    ]);
  });

  it("reads «;»", () => {
    expect(csvRows('"x";"y"\n"1,5";"2"', ";")).toEqual([
      ["x", "y"],
      ["1,5", "2"],
    ]);
  });
});

describe("csvTable", () => {
  it("names the cells by the header, in lower case", () => {
    const table = csvTable("Date, Reps \n2023-01-01, 8 \n");
    expect(table?.columns).toEqual(["date", "reps"]);
    expect(table?.rows[0]?.get("reps")).toBe("8");
  });

  it("is null for an empty file", () => {
    expect(csvTable("")).toBeNull();
  });
});

describe("cellNumber", () => {
  it.each([
    ["62.5", 62.5],
    ["62,5", 62.5],
    [" 8 ", 8],
    ["0", 0],
    ["", null],
    ["abc", null],
    ["1,234.5", null],
    [undefined, null],
  ])("reads %p as %p", (text, value) => {
    expect(cellNumber(text)).toBe(value);
  });
});

describe("tidyName", () => {
  it("tidies the spaces", () => {
    expect(tidyName("  Bench   Press (Barbell) ")).toBe("Bench Press (Barbell)");
  });
});

describe("setOfNumbers", () => {
  it("keeps the numbers above zero", () => {
    expect(
      setOfNumbers("Squat", { reps: 5, weight: 0, seconds: 0, meters: null }),
    ).toEqual({ exercise: "Squat", reps: 5 });
  });

  it("is null without any number, or without a name", () => {
    expect(
      setOfNumbers("Rest", { reps: 0, weight: 0, seconds: null, meters: 0 }),
    ).toBeNull();
    expect(
      setOfNumbers("", { reps: 5, weight: 60, seconds: null, meters: null }),
    ).toBeNull();
  });

  it("keeps a distance without its unit apart", () => {
    expect(
      setOfNumbers("Row", {
        reps: null,
        weight: null,
        seconds: 300,
        meters: null,
        distance: 1.5,
      }),
    ).toEqual({ exercise: "Row", seconds: 300, distance: 1.5 });
  });
});

describe("isoLocalMs and localMs", () => {
  it("reads a time on the phone's clock", () => {
    expect(isoLocalMs("2023-01-15 18:30:05")).toBe(
      new Date(2023, 0, 15, 18, 30, 5).getTime(),
    );
    expect(isoLocalMs("2023-01-15T08:30")).toBe(new Date(2023, 0, 15, 8, 30).getTime());
  });

  it("is null for another text or a day not on the calendar", () => {
    expect(isoLocalMs("15 Jan 2023")).toBeNull();
    expect(isoLocalMs("2023-02-30 10:00")).toBeNull();
    expect(localMs(2023, 1, 1, 24, 0, 0)).toBeNull();
  });
});
