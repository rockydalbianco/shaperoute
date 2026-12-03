import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { GroupMenu, type GroupMenuItem } from "./GroupMenu";

// The «⋯» of a group's page (TASK-537, U6).

async function shown(items: GroupMenuItem[]) {
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <GroupMenu items={items} />
    </SafeAreaProvider>,
  );
}

test("nothing to choose: no «⋯»", async () => {
  await shown([]);
  expect(screen.queryByTestId("group-menu")).toBeNull();
});

test("a choice closes the sheet and runs; a count shows on the «⋯»", async () => {
  const mute = jest.fn();
  const requests = jest.fn();
  await shown([
    { label: "Mute", onPress: mute, testID: "mute" },
    { label: "Requests (3)", count: 3, onPress: requests, testID: "requests" },
  ]);
  expect(screen.getByTestId("group-menu-count")).toHaveTextContent("3");
  expect(screen.getByTestId("group-menu")).toHaveProp("accessibilityLabel", "More, 3");
  await fireEvent.press(screen.getByTestId("group-menu"));
  await fireEvent.press(screen.getByTestId("mute"));
  expect(mute).toHaveBeenCalledTimes(1);
  expect(requests).not.toHaveBeenCalled();
});

test("without a count the «⋯» is only «More»", async () => {
  await shown([{ label: "Report", onPress: jest.fn(), testID: "report" }]);
  expect(screen.queryByTestId("group-menu-count")).toBeNull();
  expect(screen.getByTestId("group-menu")).toHaveProp("accessibilityLabel", "More");
});
