import weather from "@shaperoute/shared-types/fixtures/ski-resort-weather.json";
import { render, screen } from "@testing-library/react-native";

import { answers, apiError } from "../account/testing";
import {
  altitudeLabel,
  grouped,
  HOUR_STEP,
  precipitationLabel,
  ResortWeather,
  shownHours,
  snowLabel,
  temperatureLabel,
  windLabel,
} from "./ResortWeather";

const API = "http://api";
const ID = weather.resort_id;

function shown(fetchFn: jest.Mock) {
  return <ResortWeather resortId={ID} apiUrl={API} fetchFn={fetchFn} apiKey={null} />;
}

test("altitudes, degrees and snow, in metres or with miles in feet", () => {
  expect(grouped(1200)).toBe("1,200");
  expect(grouped(950)).toBe("950");
  expect(altitudeLabel(2500, "km")).toBe("2,500 m");
  expect(altitudeLabel(2500, "mi")).toBe("8,202 ft");
  expect(temperatureLabel(-3.4, "km")).toBe("−3°");
  expect(temperatureLabel(0.2, "km")).toBe("0°");
  expect(temperatureLabel(-5, "mi")).toBe("23°");
  expect(snowLabel(4.5, "km")).toBe("4.5 cm");
  expect(snowLabel(5.08, "mi")).toBe("2.0 in");
});

test("an hour's rain or snow and wind, in millimetres or inches, km/h or mph (TASK-510)", () => {
  expect(precipitationLabel(0.4, "km")).toBe("0.4 mm");
  expect(precipitationLabel(2.54, "mi")).toBe("0.10 in");
  expect(precipitationLabel(0, "km")).toBeNull();
  expect(precipitationLabel(null, "km")).toBeNull();
  expect(windLabel(5, "km")).toBe("18 km/h");
  expect(windLabel(5, "mi")).toBe("11 mph");
  expect(windLabel(null, "km")).toBeNull();
});

test("the row of the day shows one hour in three", () => {
  const hours = shownHours(weather.base.hours);
  expect(hours).toHaveLength(Math.ceil(24 / HOUR_STEP));
  expect(hours[1]).toBe(weather.base.hours[HOUR_STEP]);
});

test("the base and the top, each with its altitude and the snow expected", async () => {
  const fetchFn = answers({ status: 200, body: weather });
  await render(shown(fetchFn));
  expect(await screen.findByText("Base · 1,200 m")).toBeOnTheScreen();
  expect(screen.getByText("Top · 2,500 m")).toBeOnTheScreen();
  expect(screen.getByTestId("weather-base-snow")).toHaveTextContent("0.8 cm");
  expect(screen.getByTestId("weather-top-snow")).toHaveTextContent("4.5 cm");
  expect(screen.getAllByTestId("weather-hour")).toHaveLength(2 * (24 / HOUR_STEP));
  // Each column's hour as the app's language writes it (TASK-576, choice 2).
  expect(screen.getAllByText(/^\d{1,2} [AP]M$/)).toHaveLength(2 * (24 / HOUR_STEP));
  // The sky of an hour as a line sign, read by its name, and the sky of now
  // written beside it; each hour has its wind (TASK-510).
  expect(screen.getAllByLabelText("Clear").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Clear").length).toBeGreaterThan(0);
  expect(screen.getAllByTestId("weather-hour-wind")[0]).toHaveTextContent(/km\/h$/);
  expect(
    screen.getByText("Estimated from the forecast, not a snow report."),
  ).toBeOnTheScreen();
  expect(screen.queryByTestId("weather-stale")).toBeNull();
  expect(fetchFn.mock.calls[0][0]).toBe(`${API}/ski-resorts/${ID}/weather`);
});

test("one altitude only, and an older forecast said as such", async () => {
  const fetchFn = answers({
    status: 200,
    body: { ...weather, stale: true, top: null },
  });
  await render(shown(fetchFn));
  expect(await screen.findByTestId("weather-stale")).toHaveTextContent(
    "Older forecast: MET Norway is not answering.",
  );
  expect(screen.queryByTestId("weather-top")).toBeNull();
});

test("no weather from the API says it is not there now", async () => {
  const fetchFn = answers({ status: 503, body: apiError("http_503") });
  await render(shown(fetchFn));
  expect(await screen.findByText("Weather unavailable right now.")).toBeOnTheScreen();
});
