import { act, render, screen } from "@testing-library/react-native";
import type { DrawingPhoto } from "@shaperoute/shared-types";

import { ThumbPhoto } from "./ThumbPhoto";

const API = "http://api";
const TOKEN = "the-token";
const AUTH = { Authorization: `Bearer ${TOKEN}` };

function photo(n: number): DrawingPhoto {
  return { n, url: `/drawings/d/photos/${n}?v=7`, width: 1080, height: 720 };
}

function image() {
  return screen.getByTestId("thumb");
}

async function show(shown: DrawingPhoto) {
  return render(
    <ThumbPhoto
      apiUrl={API}
      token={TOKEN}
      photo={shown}
      style={{ width: 120, height: 120 }}
      testID="thumb"
    />,
  );
}

test("a cell asks for the photo's thumbnail, read with the token", async () => {
  await show(photo(1));
  expect(image()).toHaveProp("source", {
    uri: `${API}/drawings/d/photos/1?v=7&size=thumb`,
    headers: AUTH,
  });
  expect(image()).toHaveProp("resizeMode", "cover");
});

test("a thumbnail that cannot be read gives way to the photo itself, once", async () => {
  await show(photo(1));
  await act(async () => image().props.onError({ nativeEvent: { error: "404" } }));
  expect(image()).toHaveProp("source", {
    uri: `${API}/drawings/d/photos/1?v=7`,
    headers: AUTH,
  });
  // The photo itself failing too asks for nothing more.
  expect(image().props.onError).toBeUndefined();
});

test("another photo in the same cell tries its thumbnail again", async () => {
  const { rerender } = await show(photo(1));
  await act(async () => image().props.onError({ nativeEvent: { error: "404" } }));
  await rerender(
    <ThumbPhoto
      apiUrl={API}
      token={TOKEN}
      photo={photo(2)}
      style={{ width: 120, height: 120 }}
      testID="thumb"
    />,
  );
  expect(image()).toHaveProp("source", {
    uri: `${API}/drawings/d/photos/2?v=7&size=thumb`,
    headers: AUTH,
  });
});
