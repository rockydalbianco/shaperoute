import userPhotos from "@shaperoute/shared-types/fixtures/user-photos.json";
import type { UserPhoto, UserPhotosPage } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { answers } from "../account/testing";
import { DrawingsContext, type DrawingsDoor } from "../social/drawingsDoor";
import { ProfileGallery } from "./ProfileGallery";

// The cells of «Photos» (TASK-503): «Show more» draws the new photos, not
// again the ones already there.

/** Called with the photo's address each time a cell draws its photo. */
const mockDrawn = jest.fn();

jest.mock("../social/ThumbPhoto", () => ({
  ThumbPhoto: (props: { photo: { url: string } }) => {
    mockDrawn(props.photo.url);
    return null;
  },
}));

const PAGE = userPhotos as UserPhotosPage;
const [FIRST, SECOND, THIRD] = PAGE.photos;

function door() {
  const open = jest.fn();
  const value: DrawingsDoor = {
    publicKeys: new Set(),
    refreshMine: () => {},
    choiceOf: async () => null,
    choose: async () => null,
    photosOf: () => [],
    keepPhotoOf: () => false,
    removePhotoOf: () => {},
    orderOf: () => null,
    keepOrderOf: () => false,
    photoSource: () => null,
    pageOf: async () => ({ kind: "ok", value: { drawings: [], next: null, total: 0 } }),
    opening: null,
    openProblem: null,
    open,
    opened: null,
    back: () => {},
    leave: () => {},
  };
  return { value, open };
}

function page(photos: UserPhoto[], next: string | null = null) {
  return { status: 200, body: { photos, next } };
}

test("«Show more» draws the new photos and leaves the others as they were", async () => {
  const { value, open } = door();
  const fetchFn: jest.Mock = answers(page([FIRST, SECOND], "cursor-1"), page([THIRD]));
  await render(
    <DrawingsContext.Provider value={value}>
      <ProfileGallery
        publicId="someone"
        own={false}
        photos
        apiUrl="http://api"
        token="the-token"
        onSessionEnded={() => {}}
        fetchFn={fetchFn}
        apiKey={null}
      />
    </DrawingsContext.Provider>,
  );
  await fireEvent.press(screen.getByRole("tab", { name: "Photos" }));
  expect(await screen.findAllByTestId("photo-cell")).toHaveLength(2);
  mockDrawn.mockClear();
  await fireEvent.press(screen.getByRole("button", { name: "Show more" }));
  expect(await screen.findAllByTestId("photo-cell")).toHaveLength(3);
  expect(mockDrawn.mock.calls).toEqual([[THIRD.url]]);
  // A photo of the first page still opens its own drawing.
  await fireEvent.press(screen.getAllByTestId("photo-cell")[1]);
  expect(open).toHaveBeenCalledWith({ id: SECOND.drawing_id });
});
