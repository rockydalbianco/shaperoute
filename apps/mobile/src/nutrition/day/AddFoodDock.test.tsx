import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StyleSheet } from "react-native";

import { TabBarRoomContext } from "../../tabs/tabBarRoom";
import { MIN_TAP_SIZE, space } from "../../theme/tokens";
import { AddFoodDock } from "./AddFoodDock";

// «Add food» at the foot of the new «Diary» (TASK-694, rule 7).

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

test("the yellow button at the foot, over the tab bar, says its height", async () => {
  const onPress = jest.fn();
  const onHeight = jest.fn();
  await render(
    <SafeAreaProvider>
      <TabBarRoomContext.Provider value={60}>
        <AddFoodDock onPress={onPress} onHeight={onHeight} />
      </TabBarRoomContext.Provider>
    </SafeAreaProvider>,
  );
  const dock = screen.getByTestId("nutrition-dock");
  const style = StyleSheet.flatten(dock.props.style);
  expect(style).toMatchObject({ position: "absolute", bottom: 0 });
  expect(style.paddingBottom).toBeGreaterThanOrEqual(60 + space.sm);

  await fireEvent(dock, "layout", { nativeEvent: { layout: { height: 128 } } });
  expect(onHeight).toHaveBeenCalledWith(128);

  const button = screen.getByRole("button", { name: "Add food" });
  expect(StyleSheet.flatten(button.props.style).minHeight).toBeGreaterThanOrEqual(
    MIN_TAP_SIZE,
  );
  await fireEvent.press(button);
  expect(onPress).toHaveBeenCalledTimes(1);
});
