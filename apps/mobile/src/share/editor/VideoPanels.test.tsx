import type { LatLon } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { PostRun } from "../postRun";
import { FIRST_EDIT, type VideoEdit } from "../videoEdit";
import { VideoPanel, type VideoTool } from "./VideoPanels";

jest.mock("react-native-webview");
jest.mock("../myImage", () => ({
  ...jest.requireActual<typeof import("../myImage")>("../myImage"),
  myImageUri: jest.fn(() => null),
  pickMyImage: jest.fn(),
  removeMyImage: jest.fn(),
}));

/** A straight line north, a point every 50 m. */
function north(metres: number): LatLon[] {
  return Array.from({ length: metres / 50 + 1 }, (_, i): LatLon => [
    46.07 + (i * 50) / 111_195,
    11.12,
  ]);
}

const RUN: PostRun = {
  key: "run-1",
  title: "Heart in Trento",
  track: north(5200),
  distanceM: 5200,
  durationMs: (28 * 60 + 10) * 1000,
};

async function shown(
  tool: VideoTool,
  edit: VideoEdit = FIRST_EDIT,
  onChange = jest.fn(),
) {
  await render(<VideoPanel tool={tool} run={RUN} edit={edit} onChange={onChange} />);
  return onChange;
}

describe("the video's panels (TASK-529 part B3, the rows of TASK-408 C1)", () => {
  it("has the line's colour in «Colour», yellow when the post opens", async () => {
    const onChange = await shown("colour");
    expect(screen.getByText("Line colour")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Yellow" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "Pink" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...FIRST_EDIT, line: "pink" });
  });

  it("has the look and the scenes in «Style», «Night» when the post opens", async () => {
    const onChange = await shown("style");
    expect(screen.getByText("Style")).toBeOnTheScreen();
    expect(screen.getByText("Scenes")).toBeOnTheScreen();
    expect(screen.getByRole("radio", { name: "Night" })).toBeChecked();
    // Nothing of the other panels.
    expect(screen.queryByText("Character")).toBeNull();
    expect(screen.queryByText("Line colour")).toBeNull();
    await fireEvent.press(screen.getByRole("radio", { name: "3D" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...FIRST_EDIT, style: "3d" });
  });

  it("has the animals in «Character», none when the post opens", async () => {
    const onChange = await shown("character");
    expect(screen.getByRole("radio", { name: "No animal" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "Horse" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...FIRST_EDIT, character: "horse" });
  });

  it("has the emoji along the way and at the end in «Emoji», none when the post opens", async () => {
    const onChange = await shown("emoji");
    expect(screen.getByText("Along the way")).toBeOnTheScreen();
    expect(screen.getByText("At the end")).toBeOnTheScreen();
    expect(screen.getByTestId("along-none")).toBeChecked();
    expect(screen.getByTestId("end-none")).toBeChecked();
    await fireEvent.press(screen.getByTestId("along-⭐"));
    expect(onChange).toHaveBeenLastCalledWith({ ...FIRST_EDIT, along: "⭐" });
    await fireEvent.press(screen.getByTestId("end-🎆"));
    expect(onChange).toHaveBeenLastCalledWith({ ...FIRST_EDIT, end: "🎆" });
  });
});

describe("the video's «Style», the scenes (TASK-408 C2)", () => {
  it("shows the three scenes in order, the opening off and the whole drawing at the end, as before", async () => {
    await shown("style");
    expect(screen.getByRole("switch", { name: "Opening" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "The route" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Ending" })).toBeChecked();
    expect(screen.getByTestId("ending-drawing")).toBeChecked();
    // What the opening shows only once it is on.
    expect(screen.queryByTestId("opening-drawing")).toBeNull();
    expect(screen.queryByText("At least one scene stays on.")).toBeNull();
  });

  it("turns a scene on and off, and moves it left or right", async () => {
    const onChange = await shown("style");
    await fireEvent.press(screen.getByTestId("scene-opening"));
    expect(onChange).toHaveBeenLastCalledWith({ ...FIRST_EDIT, off: [] });
    await fireEvent.press(screen.getByTestId("scene-ending"));
    expect(onChange).toHaveBeenLastCalledWith({
      ...FIRST_EDIT,
      off: ["opening", "ending"],
    });
    await fireEvent.press(screen.getByRole("button", { name: "Ending, Move left" }));
    expect(onChange).toHaveBeenLastCalledWith({
      ...FIRST_EDIT,
      order: ["opening", "ending", "route"],
    });
    // No arrow past either end.
    expect(screen.queryByTestId("scene-opening-left")).toBeNull();
    expect(screen.queryByTestId("scene-ending-right")).toBeNull();
  });

  it("keeps the last scene on, and says so", async () => {
    const edit = { ...FIRST_EDIT, off: ["opening", "route"] } as VideoEdit;
    const onChange = await shown("style", edit);
    expect(screen.getByText("At least one scene stays on.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("scene-ending"));
    expect(onChange).toHaveBeenLastCalledWith(edit);
  });

  it("chooses what the opening shows and how it gives way, with the opening on", async () => {
    const open = { ...FIRST_EDIT, off: [] };
    const onChange = await shown("style", open);
    expect(screen.getByTestId("opening-drawing")).toBeChecked();
    expect(screen.getByTestId("cut-fade")).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "Title" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...open, opening: "title" });
    await fireEvent.press(screen.getByRole("radio", { name: "Cut" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...open, cut: "cut" });
  });

  it("chooses the ending", async () => {
    const onChange = await shown("style");
    await fireEvent.press(screen.getByRole("radio", { name: "All three" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...FIRST_EDIT, ending: "all" });
  });

  it("hides the ending's choices with the ending off", async () => {
    await shown("style", { ...FIRST_EDIT, off: ["ending"] });
    expect(screen.getByText("Scenes")).toBeOnTheScreen();
    expect(screen.queryByTestId("ending-drawing")).toBeNull();
  });

  it("offers no camera on the other styles", async () => {
    await shown("style");
    expect(screen.getByText("Scenes")).toBeOnTheScreen();
    expect(screen.queryByTestId("camera-behind")).toBeNull();
  });

  it("offers no camera on «3D» with the route off", async () => {
    await shown("style", { ...FIRST_EDIT, style: "3d", off: ["route"] });
    expect(screen.getByText("Scenes")).toBeOnTheScreen();
    expect(screen.queryByTestId("camera-behind")).toBeNull();
  });

  it("chooses the camera behind the animal, around the run as before, or the line from above", async () => {
    const threeD = { ...FIRST_EDIT, style: "3d" as const };
    const onChange = await shown("style", threeD);
    expect(screen.getByTestId("camera-around")).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "Camera behind" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...threeD, camera: "behind" });
    await fireEvent.press(screen.getByRole("radio", { name: "Line in 2D" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...threeD, camera: "line" });
  });
});

describe("the video's «Character», with the runner's own image (TASK-417)", () => {
  const myImage = jest.requireMock<typeof import("../myImage")>("../myImage");

  beforeEach(() => {
    jest.mocked(myImage.myImageUri).mockReturnValue(null);
    jest.mocked(myImage.pickMyImage).mockReset();
    jest.mocked(myImage.removeMyImage).mockReset();
  });

  it("offers «My image» after «No animal»: empty, it opens the ways to one, and where it stays", async () => {
    const onChange = await shown("character");
    const tile = screen.getByRole("radio", { name: "My image" });
    expect(tile).not.toBeChecked();
    expect(screen.queryByText("Choose a photo")).toBeNull();
    await fireEvent.press(tile);
    expect(screen.getByRole("button", { name: "Choose a photo" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Take a photo" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Remove image" })).toBeNull();
    expect(
      screen.getByText(
        "Your image stays on this phone. It leaves only in the video you share.",
      ),
    ).toBeOnTheScreen();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("chooses the image once it is picked", async () => {
    jest
      .mocked(myImage.pickMyImage)
      .mockResolvedValueOnce({ kind: "picked", uri: "file:///app/my-image.jpg" });
    const onChange = await shown("character");
    await fireEvent.press(screen.getByRole("radio", { name: "My image" }));
    await fireEvent.press(screen.getByRole("button", { name: "Take a photo" }));
    expect(myImage.pickMyImage).toHaveBeenCalledWith("camera");
    expect(onChange).toHaveBeenLastCalledWith({ ...FIRST_EDIT, character: "my_image" });
  });

  it("says so when the image cannot be read, and chooses nothing", async () => {
    jest.mocked(myImage.pickMyImage).mockResolvedValueOnce({ kind: "unreadable" });
    const onChange = await shown("character");
    await fireEvent.press(screen.getByRole("radio", { name: "My image" }));
    await fireEvent.press(screen.getByRole("button", { name: "Choose a photo" }));
    expect(myImage.pickMyImage).toHaveBeenCalledWith("library");
    expect(
      screen.getByText("This image can't be read. The video goes out without it."),
    ).toBeOnTheScreen();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("chooses an image kept from before at once", async () => {
    jest.mocked(myImage.myImageUri).mockReturnValue("file:///app/my-image.gif");
    const onChange = await shown("character");
    await fireEvent.press(screen.getByRole("radio", { name: "My image" }));
    expect(onChange).toHaveBeenLastCalledWith({ ...FIRST_EDIT, character: "my_image" });
    expect(screen.queryByText("Choose a photo")).toBeNull();
  });

  it("opens the ways again with the image chosen, and takes it off when asked", async () => {
    jest.mocked(myImage.myImageUri).mockReturnValue("file:///app/my-image.gif");
    const onChange = await shown("character", { ...FIRST_EDIT, character: "my_image" });
    expect(screen.getByRole("radio", { name: "My image" })).toBeChecked();
    await fireEvent.press(screen.getByRole("radio", { name: "My image" }));
    await fireEvent.press(screen.getByRole("button", { name: "Remove image" }));
    expect(myImage.removeMyImage).toHaveBeenCalled();
    expect(onChange).toHaveBeenLastCalledWith({ ...FIRST_EDIT, character: null });
  });
});
