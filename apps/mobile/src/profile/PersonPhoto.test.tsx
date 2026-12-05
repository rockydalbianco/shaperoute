import people from "@shaperoute/shared-types/fixtures/people.json";
import type { Person } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { personPhotoSource } from "../api/people";
import { PersonPhoto } from "./PersonPhoto";

const URL = "http://api";
const [ada, adam] = people.people as Person[];
// Ada as a server from before TASK-556 sends her: the picture in base64 only.
const { photo_url: _, ...adaBefore } = ada;
// Ada as the server sends her to an app that says «photo_urls».
const adaNow: Person = { ...ada, photo: null };
const SOURCE = personPhotoSource(URL, "t", ada, null);

describe("a member in a circle (TASK-556)", () => {
  test("a server from before: the picture in base64, as before", async () => {
    await render(
      <PersonPhoto
        person={adaBefore}
        size={40}
        source={personPhotoSource(URL, "t", adaBefore)}
      />,
    );
    expect(screen.getByTestId("avatar-photo").props.source).toEqual({
      uri: `data:image/jpeg;base64,${ada.photo}`,
    });
    expect(screen.queryByTestId("person-photo")).toBeNull();
  });

  test("the picture at its address, over the letter that shows meanwhile", async () => {
    await render(<PersonPhoto person={adaNow} size={40} source={SOURCE} />);
    expect(screen.getByTestId("person-photo").props.source).toEqual({
      uri: `${URL}${ada.photo_url}`,
      headers: { Authorization: "Bearer t" },
    });
    expect(screen.getByText("A")).toBeOnTheScreen();
  });

  test("with both, the address over the base64", async () => {
    await render(<PersonPhoto person={ada} size={40} source={SOURCE} />);
    expect(screen.getByTestId("person-photo")).toBeOnTheScreen();
    expect(screen.getByTestId("avatar-photo")).toBeOnTheScreen();
  });

  test("a picture that does not come leaves what is under", async () => {
    const { rerender } = await render(
      <PersonPhoto person={adaNow} size={40} source={SOURCE} />,
    );
    await fireEvent(screen.getByTestId("person-photo"), "error");
    expect(screen.queryByTestId("person-photo")).toBeNull();
    expect(screen.getByText("A")).toBeOnTheScreen();
    // A new picture has a new address, and is tried.
    const newer = { uri: `${URL}/users/x/photo?v=2`, headers: {} };
    await rerender(<PersonPhoto person={adaNow} size={40} source={newer} />);
    expect(screen.getByTestId("person-photo").props.source).toEqual(newer);
  });

  test("no picture: the letter", async () => {
    await render(<PersonPhoto person={adam} size={40} source={null} />);
    expect(screen.getByText("A")).toBeOnTheScreen();
    expect(screen.queryByTestId("person-photo")).toBeNull();
    expect(screen.queryByTestId("avatar-photo")).toBeNull();
  });
});
