/**
 * The weather's line signs (TASK-510 part C): MET Norway's symbols as the
 * signs of the sheet the user approved, the night's moon, a name read where
 * the sign stands alone.
 */
import { render, screen } from "@testing-library/react-native";

import { color } from "../theme/tokens";
import {
  WEATHER_ICONS,
  WeatherIcon,
  weatherKeyOf,
  weatherName,
  weatherTint,
} from "./WeatherIcon";

test("MET Norway's symbols as signs, day or night", () => {
  expect(weatherKeyOf("heavysnowshowers_day")).toBe("cloud-snow");
  expect(weatherKeyOf("clearsky_night")).toBe("moon");
  expect(weatherKeyOf("clearsky_day")).toBe("sun");
  expect(weatherKeyOf("partlycloudy_night")).toBe("cloud-moon");
  expect(weatherKeyOf("fair_day")).toBe("cloud-sun");
  expect(weatherKeyOf("cloudy")).toBe("cloud");
  expect(weatherKeyOf("lightrain")).toBe("cloud-drizzle");
  expect(weatherKeyOf("heavyrainshowers_day")).toBe("cloud-rain");
  expect(weatherKeyOf("sleet")).toBe("cloud-hail");
  expect(weatherKeyOf("fog")).toBe("cloud-fog");
  expect(weatherKeyOf("lightrainandthunder")).toBe("cloud-lightning");
  expect(weatherKeyOf(null)).toBeNull();
  expect(weatherKeyOf("something_new")).toBeNull();
});

test("every sign has its picture and a name", () => {
  for (const key of Object.keys(WEATHER_ICONS) as (keyof typeof WEATHER_ICONS)[]) {
    expect(weatherName(key)).not.toBe("");
  }
  expect(weatherName("cloud-sun")).toBe("Partly cloudy");
});

test("a sign alone is read by its name, in its sky's token colour", async () => {
  await render(<WeatherIcon weather="cloud-snow" size={18} spoken />);
  const sign = screen.getByLabelText("Snow");
  expect(sign).toHaveStyle({ width: 18, tintColor: color.weather.snow });
  expect(sign.props.source).toBe(WEATHER_ICONS["cloud-snow"]);
});

test("each sky its colour: the sun amber, rain blue, thunder violet (TASK-510)", () => {
  expect(weatherTint("sun")).toBe(color.weather.sun);
  expect(weatherTint("cloud-sun")).toBe(color.weather.sun);
  expect(weatherTint("moon")).toBe(color.weather.cloud);
  expect(weatherTint("cloud-drizzle")).toBe(color.weather.rain);
  expect(weatherTint("cloud-hail")).toBe(color.weather.snow);
  expect(weatherTint("cloud-lightning")).toBe(color.weather.thunder);
  expect(weatherTint("cloud-fog")).toBe(color.weather.fog);
  expect(weatherTint("sun")).not.toBe(color.accent);
});

test("no sign, nothing drawn", async () => {
  await render(<WeatherIcon weather={null} size={18} />);
  expect(screen.toJSON()).toBeNull();
});
