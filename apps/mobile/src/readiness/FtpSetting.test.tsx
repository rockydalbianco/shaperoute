/**
 * The rider's FTP on «Ready today?» (TASK-603 part C2): typed, or 95% of a
 * 20-minute average; refused outside 50–600 W with the reason; cleared.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { KeptValue } from "../storage/keptValue";
import { FtpSetting } from "./FtpSetting";
import { ftpStore } from "./ftpStore";

function memory(value: unknown = null): KeptValue {
  const box = {
    value,
    load: () => box.value,
    save: (next: unknown) => {
      box.value = next;
      return true;
    },
  };
  return box;
}

async function type(text: string): Promise<void> {
  const input = screen.getByTestId("readiness-ftp-input");
  await fireEvent.changeText(input, text);
  await fireEvent(input, "endEditing");
}

describe("FtpSetting", () => {
  it("keeps the FTP typed and shows it", async () => {
    const file = memory();
    const store = ftpStore(() => file);
    await render(<FtpSetting store={store} />);
    expect(screen.getByText("Without it, the bike session goes by feel.")).toBeTruthy();
    await type("250");
    expect(store.load()).toBe(250);
    expect(screen.getByTestId("readiness-ftp-input").props.value).toBe("250");
  });

  it("keeps 95% of a 20-minute average, then shows the FTP", async () => {
    const file = memory();
    const store = ftpStore(() => file);
    await render(<FtpSetting store={store} />);
    await fireEvent.press(screen.getByTestId("readiness-ftp-twenty"));
    expect(screen.getByText("MuW takes 95% of it as your FTP.")).toBeTruthy();
    await type("263");
    expect(store.load()).toBe(250);
    expect(screen.getByTestId("readiness-ftp-input").props.value).toBe("250");
    expect(
      screen.getByTestId("readiness-ftp-ftp").props.accessibilityState.checked,
    ).toBe(true);
  });

  it("refuses an FTP outside 50–600 W, says why, and keeps the one before", async () => {
    const file = memory({ ftpW: 250 });
    const store = ftpStore(() => file);
    await render(<FtpSetting store={store} />);
    for (const text of ["700", "40", "2a"]) {
      await type(text);
      expect(screen.getByText("Enter an FTP between 50 and 600 W.")).toBeTruthy();
      expect(store.load()).toBe(250);
    }
    await fireEvent.press(screen.getByTestId("readiness-ftp-twenty"));
    await type("700");
    expect(screen.getByText("Enter an FTP between 50 and 600 W.")).toBeTruthy();
    expect(store.load()).toBe(250);
  });

  it("takes the FTP back with «Clear» or an empty box, not with an empty average", async () => {
    const file = memory({ ftpW: 250 });
    const store = ftpStore(() => file);
    await render(<FtpSetting store={store} />);
    await fireEvent.press(screen.getByTestId("readiness-ftp-twenty"));
    await type("");
    expect(store.load()).toBe(250);
    await fireEvent.press(screen.getByTestId("readiness-ftp-clear"));
    expect(store.load()).toBeNull();
    expect(screen.queryByTestId("readiness-ftp-clear")).toBeNull();
    store.keep(240);
    await fireEvent.press(screen.getByTestId("readiness-ftp-ftp"));
    await type("");
    expect(store.load()).toBeNull();
  });
});
