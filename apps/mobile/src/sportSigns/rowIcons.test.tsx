/**
 * The rows of «Settings» with a line sign each (TASK-510 part E): drawn in
 * `textMuted`, not read, the row's own label says what it is.
 */
import { render, screen } from "@testing-library/react-native";

import { AboutRows } from "../about/AboutRows";
import { color } from "../theme/tokens";
import { RowIcon, ROW_SIGN } from "./RowIcon";
import { ROW_ICONS } from "./rowIcons";

const hidden = { includeHiddenElements: true };
const key = (source: unknown) => JSON.stringify(source);

test("every row has its sign; only the mail rows share one", () => {
  const signs = Object.entries(ROW_ICONS).map(([name, source]) => [name, key(source)]);
  for (const [, sign] of signs) {
    expect(sign).toBeDefined();
  }
  const mail = key(ROW_ICONS.email);
  const others = signs.filter(([, sign]) => sign !== mail).map(([, sign]) => sign);
  expect(new Set(others).size).toBe(others.length);
  expect(
    signs
      .filter(([, sign]) => sign === mail)
      .map(([name]) => name)
      .sort(),
  ).toEqual(["email", "emailNotifications", "messages"]);
});

test("a sign is muted and hidden from VoiceOver", async () => {
  await render(<RowIcon name="phone" />);
  const sign = screen.getByTestId("row-icon-phone", hidden);
  expect(sign).toHaveStyle({ tintColor: color.textMuted, width: ROW_SIGN });
  expect(screen.queryByTestId("row-icon-phone")).toBeNull();
});

test("«Help», «Terms» and «Privacy» each with its sign, no emoji", async () => {
  await render(<AboutRows onOpen={jest.fn()} />);
  for (const name of ["help", "terms", "privacy"]) {
    expect(screen.getByTestId(`row-icon-${name}`, hidden)).toBeTruthy();
  }
  expect(screen.queryByText(/❓|📄|🔒/, hidden)).toBeNull();
  expect(screen.getByRole("button", { name: "Help" })).toBeOnTheScreen();
});
