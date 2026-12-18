import type { LogbookFlight } from "./logbook";
import {
  type Clock,
  type CsvHeadings,
  csvField,
  distanceField,
  hoursMinutes,
  logbookCsv,
  logbookFileName,
  phoneClock,
  separatorOf,
} from "./logbookCsv";

/** The clock in UTC, so the test reads the same anywhere. */
const UTC: Clock = {
  date: (ms) => new Date(ms).toISOString().slice(0, 10),
  time: (ms) => new Date(ms).toISOString().slice(11, 16),
};

const HEADINGS: CsvHeadings = {
  date: "Data",
  takeoffTime: "Ora di decollo",
  duration: "Durata",
  distance: "Distanza",
  takeoff: "Decollo",
  place: "Luogo",
  wing: "Vela",
};

function flight(over: Partial<LogbookFlight> = {}): LogbookFlight {
  return {
    key: "0123456789abcdef",
    startMs: Date.UTC(2026, 6, 14, 10, 5),
    durationS: 3900,
    distanceM: 12_345,
    start: [46.02, 11.8],
    place: "Feltre",
    ...over,
  };
}

describe("the fields", () => {
  it("parts the fields by «;» where decimals take a comma", () => {
    expect(["it", "de", "fr", "es"].map((one) => separatorOf(one as "it"))).toEqual([
      ";",
      ";",
      ";",
      ";",
    ]);
    expect(separatorOf("en")).toBe(",");
  });

  it("quotes a field with the separator, a quote or a line break", () => {
    expect(csvField("Monte Avena", ",")).toBe("Monte Avena");
    expect(csvField("Avena, nord", ",")).toBe('"Avena, nord"');
    expect(csvField("Avena, nord", ";")).toBe("Avena, nord");
    expect(csvField('Il "Col"', ";")).toBe('"Il ""Col"""');
    expect(csvField("a\nb", ";")).toBe('"a\nb"');
  });

  it("never lets a spreadsheet run a name as a formula", () => {
    expect(csvField("=HYPERLINK(1)", ",")).toBe("'=HYPERLINK(1)");
    expect(csvField("-1", ";")).toBe("'-1");
  });

  it("writes hours and minutes, the hours as many as they are", () => {
    expect(hoursMinutes(3900)).toBe("1:05");
    expect(hoursMinutes(29)).toBe("0:00");
    expect(hoursMinutes(360_000)).toBe("100:00");
    expect(hoursMinutes(Number.NaN)).toBe("0:00");
  });

  it("writes the distance with one decimal in the app's unit", () => {
    expect(distanceField(12_345, "km", "en")).toBe("12.3");
    expect(distanceField(12_345, "km", "it")).toBe("12,3");
    expect(distanceField(16_093.44, "mi", "en")).toBe("10.0");
    expect(distanceField(-1, "km", "en")).toBe("0.0");
  });
});

describe("logbookCsv", () => {
  it("writes the headings and one flight a line, the oldest first", () => {
    const text = logbookCsv(
      [
        {
          flight: flight({ startMs: Date.UTC(2026, 7, 1, 9, 0) }),
          takeoff: null,
          wing: null,
        },
        { flight: flight(), takeoff: "Monte Avena", wing: "Ozone Rush 6" },
      ],
      { headings: HEADINGS, units: "km", language: "it", clock: UTC },
    );
    expect(text).toBe(
      "\uFEFF" +
        "Data;Ora di decollo;Durata;Distanza (km);Decollo;Luogo;Vela\r\n" +
        "2026-07-14;10:05;1:05;12,3;Monte Avena;Feltre;Ozone Rush 6\r\n" +
        "2026-08-01;09:00;1:05;12,3;;Feltre;\r\n",
    );
  });

  it("uses commas and miles in English with miles", () => {
    const text = logbookCsv(
      [{ flight: flight({ place: null }), takeoff: "Avena, north", wing: null }],
      {
        headings: { ...HEADINGS, distance: "Distance" },
        units: "mi",
        language: "en",
        clock: UTC,
      },
    );
    expect(text.split("\r\n")[0]).toContain(",Distance (mi),");
    expect(text.split("\r\n")[1]).toBe('2026-07-14,10:05,1:05,7.7,"Avena, north",,');
  });

  it("has only the headings without flights", () => {
    const text = logbookCsv([], { headings: HEADINGS, units: "km", language: "it" });
    expect(text.split("\r\n")).toHaveLength(2);
  });
});

describe("the file's name", () => {
  it("has the day", () => {
    expect(logbookFileName(Date.UTC(2026, 11, 17, 12), UTC)).toBe(
      "MuW-logbook-2026-12-17.csv",
    );
  });

  it("reads the phone's clock by default", () => {
    const at = new Date(2026, 11, 17, 12, 7).getTime();
    expect(phoneClock.date(at)).toBe("2026-12-17");
    expect(phoneClock.time(at)).toBe("12:07");
    expect(logbookFileName(at)).toBe("MuW-logbook-2026-12-17.csv");
  });
});
