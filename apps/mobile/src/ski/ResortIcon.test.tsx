import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color } from "../theme/tokens";
import { flagOf, initialsOf, ResortIcon, SIGN_TINTS, tintOf } from "./ResortIcon";

// Which resort it is, beside its name (TASK-549 part F1): its icon from
// MuW's server, or MuW's sign.

const API = "http://api";
const ALPE = {
  id: "c0ffee01",
  name: "Alpe Bianca",
  country: "IT",
  icon_url: "/ski-resorts/c0ffee01/icon?v=3",
};

test("the initials: the words with a capital, at most two", () => {
  expect(initialsOf("Alpe Bianca")).toBe("AB");
  expect(initialsOf("Kronplatz - Plan de Corones")).toBe("KP");
  expect(initialsOf("Val di Fassa")).toBe("VF");
  expect(initialsOf("ski area")).toBe("SA");
  expect(initialsOf("Åre")).toBe("Å");
});

test("the same resort always has the same tint, one of the recipes'", () => {
  expect(tintOf("c0ffee01")).toBe(tintOf("c0ffee01"));
  expect(SIGN_TINTS).toContain(tintOf("abc"));
});

test("the flag of a country code; nothing for anything else", () => {
  expect(flagOf("IT")).toBe("🇮🇹");
  expect(flagOf("at")).toBe("🇦🇹");
  expect(flagOf(null)).toBe("");
  expect(flagOf("ITA")).toBe("");
});

test("with an icon: read from MuW's server, with the API key", async () => {
  await render(<ResortIcon resort={ALPE} apiUrl={API} apiKey="k1" />);
  expect(screen.getByTestId("resort-icon-c0ffee01").props.source).toEqual({
    uri: `${API}/ski-resorts/c0ffee01/icon?v=3`,
    headers: { "X-API-Key": "k1" },
  });
});

test("an icon that does not load gives way to the sign", async () => {
  await render(<ResortIcon resort={ALPE} apiUrl={API} apiKey={null} />);
  await fireEvent(screen.getByTestId("resort-icon-c0ffee01"), "error");
  expect(
    screen.getByTestId("resort-sign-c0ffee01", { includeHiddenElements: true }),
  ).toBeTruthy();
});

test("without an icon: the initials on the resort's tint, with the flag", async () => {
  const { icon_url: _none, ...plain } = ALPE;
  await render(<ResortIcon resort={plain} apiUrl={API} apiKey={null} />);
  const sign = screen.getByTestId("resort-sign-c0ffee01", {
    includeHiddenElements: true,
  });
  expect(StyleSheet.flatten(sign.props.style)).toMatchObject({
    backgroundColor: color.dish[tintOf("c0ffee01")],
  });
  expect(screen.getByText("AB", { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByText("🇮🇹", { includeHiddenElements: true })).toBeTruthy();
  expect(screen.queryByTestId("resort-icon-c0ffee01")).toBeNull();
});
