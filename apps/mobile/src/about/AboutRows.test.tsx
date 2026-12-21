import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { type StyleProp, StyleSheet, type ViewStyle } from "react-native";

import { saveLanguageChoice } from "../i18n/language";
import { useLanguage } from "../i18n/useLanguage";
import { InSettingsGroup } from "../settings/settingsGroup";
import { color, space } from "../theme/tokens";
import { aboutName, AboutRows } from "./AboutRows";

/** The rows under a root that follows the language, as in the app. */
function AsInTheApp({ onOpen }: { onOpen: (id: string) => void }) {
  useLanguage();
  return <AboutRows onOpen={onOpen} />;
}

afterEach(async () => {
  await act(async () => saveLanguageChoice("phone"));
});

test("three rows, each a button that opens its own text", async () => {
  const onOpen = jest.fn();
  await render(<AsInTheApp onOpen={onOpen} />);
  expect(screen.getAllByRole("button")).toHaveLength(3);
  await fireEvent.press(screen.getByRole("button", { name: "Help" }));
  await fireEvent.press(screen.getByRole("button", { name: "Terms" }));
  await fireEvent.press(screen.getByRole("button", { name: "Privacy" }));
  expect(onOpen.mock.calls).toEqual([["help"], ["terms"], ["privacy"]]);
});

test("the rows are in the app's language", async () => {
  await act(async () => saveLanguageChoice("it"));
  await render(<AsInTheApp onOpen={jest.fn()} />);
  expect(screen.getByRole("button", { name: "Aiuto" })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Termini" })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Privacy" })).toBeOnTheScreen();
});

test("each text has the name of its row", () => {
  expect(aboutName("help")).toBe("Help");
  expect(aboutName("terms")).toBe("Terms");
  expect(aboutName("privacy")).toBe("Privacy");
});

type Json = {
  type: string;
  props: Record<string, unknown>;
  children: (Json | string)[] | null;
};

/** Every node of `tree` (and below) that `keep` takes. */
function nodesOf(tree: Json | Json[] | null, keep: (node: Json) => boolean): Json[] {
  if (tree === null) {
    return [];
  }
  if (Array.isArray(tree)) {
    return tree.flatMap((node) => nodesOf(node, keep));
  }
  const below = (tree.children ?? []).filter(
    (child): child is Json => typeof child !== "string",
  );
  return [
    ...(keep(tree) ? [tree] : []),
    ...below.flatMap((node) => nodesOf(node, keep)),
  ];
}

/** The lines between rows: one device pixel of `hairline`, and how far in. */
function lineInsets(
  tree: Json | Json[] | null = screen.toJSON() as unknown as Json | null,
) {
  return nodesOf(tree, (node) => {
    const style = StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>) ?? {};
    return (
      node.type === "View" &&
      style.height === StyleSheet.hairlineWidth &&
      style.backgroundColor === color.hairline
    );
  }).map(
    (node) =>
      StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>).marginHorizontal,
  );
}

test("alone, the lines are set in from the edge, as before", async () => {
  await render(<AboutRows onOpen={jest.fn()} />);
  expect(lineInsets()).toEqual([space.md, space.md]);
});

test("in a card of «Settings» the lines run from edge to edge (TASK-523 C2)", async () => {
  await render(
    <InSettingsGroup.Provider value={true}>
      <AboutRows onOpen={jest.fn()} />
    </InSettingsGroup.Provider>,
  );
  expect(lineInsets()).toEqual([undefined, undefined]);
  expect(screen.getAllByRole("button")).toHaveLength(3);
});
