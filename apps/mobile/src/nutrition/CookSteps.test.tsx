import { fireEvent, render, screen } from "@testing-library/react-native";

import { CookSteps } from "./CookSteps";

jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const STEPS = ["Boil the water.", "Cook the pasta.", "Serve."];

async function cook(onClose = jest.fn()) {
  await render(<CookSteps visible name="Pasta" steps={STEPS} onClose={onClose} />);
  return onClose;
}

test("closed, it shows nothing", async () => {
  await render(
    <CookSteps visible={false} name="Pasta" steps={STEPS} onClose={jest.fn()} />,
  );
  expect(screen.queryByTestId("cook-steps")).toBeNull();
});

test("it opens on the first step, with the dish's name, and cannot go back", async () => {
  await cook();
  expect(screen.getByRole("header", { name: "Pasta" })).toBeOnTheScreen();
  expect(screen.getByTestId("cook-count")).toHaveTextContent("Step 1 of 3");
  expect(screen.getByTestId("cook-step")).toHaveTextContent("Boil the water.");
  expect(screen.getByTestId("cook-back")).toBeDisabled();
  expect(screen.getByRole("button", { name: "Next" })).toBeOnTheScreen();
});

test("«Next» and «Back» move a step; the last one has «Done», which closes", async () => {
  const onClose = await cook();
  await fireEvent.press(screen.getByTestId("cook-next"));
  expect(screen.getByTestId("cook-step")).toHaveTextContent("Cook the pasta.");
  await fireEvent.press(screen.getByTestId("cook-back"));
  expect(screen.getByTestId("cook-count")).toHaveTextContent("Step 1 of 3");
  await fireEvent.press(screen.getByTestId("cook-next"));
  await fireEvent.press(screen.getByTestId("cook-next"));
  expect(screen.getByTestId("cook-step")).toHaveTextContent("Serve.");
  expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("the cross closes it at any step", async () => {
  const onClose = await cook();
  await fireEvent.press(screen.getByLabelText("Close"));
  expect(onClose).toHaveBeenCalledTimes(1);
});
