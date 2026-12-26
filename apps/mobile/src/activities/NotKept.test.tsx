/**
 * «Save» on a phone that cannot keep what just ended (TASK-682): one
 * sentence for every sport, where a workout at the gym, a match indoors and
 * a swim in a pool were told «This run…». It stays on the screen, to save
 * again. The end with a track has it in RunEnd.test.tsx, the workout written
 * by hand in GymByHand.test.tsx.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { GymEnd } from "../gym/GymEnd";
import { chooseExercise, finishWorkout, logSet, newWorkout } from "../gym/workout";
import { SignedIn } from "../health/sleepEnd.testing";
import { saveLanguageChoice } from "../i18n/language";
import { basketWhistle, endBasket, newBasket } from "../match/basketState";
import { CourtIndoorEnd } from "../match/CourtIndoorEnd";
import { IndoorMatchEnd } from "../match/IndoorMatchEnd";
import { endMatch, newMatch, whistle } from "../match/matchState";
import { finishPoolSwim, newPoolSwim } from "../pool/poolSwim";
import { PoolSwimEnd } from "../pool/PoolSwimEnd";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const KEY = "key12345abc";
const T0 = Date.UTC(2026, 10, 27, 17);
const END = T0 + 40 * 60_000;
const NOT_KEPT = "This activity could not be kept on the phone. Try again.";

/** The phone refused the file. */
const refused = () => "not_written" as const;
/** «Next time» of the gym, with no network. */
const away = async () => ({ kind: "unreachable" as const, url: "" });

const gym = () => {
  const started = chooseExercise(
    newWorkout(KEY, T0),
    { exercise: "bench_press", kind: "load" },
    T0,
  );
  const logged = logSet(started, { reps: 10, load_kg: 60 }, T0 + 60_000)!;
  return (
    <GymEnd
      workout={finishWorkout(logged, END)}
      onSave={refused}
      health={null}
      sleep={null}
      heart={null}
      coach={() => ({ calendar: away, session: away, plans: away, activities: away })}
    />
  );
};

const futsal = () => {
  const match = endMatch(whistle(newMatch("futsal", T0), T0), END);
  return (
    <IndoorMatchEnd
      indoor={{ key: KEY, match: { ...match, sport: "futsal" } }}
      onSave={refused}
      distance={null}
      heart={null}
    />
  );
};

const basketball = () => (
  <CourtIndoorEnd
    indoor={{ key: KEY, match: endBasket(basketWhistle(newBasket(T0), T0), END) }}
    onSave={refused}
    distance={null}
    heart={null}
  />
);

const pool = () => (
  <PoolSwimEnd
    swim={finishPoolSwim(newPoolSwim(KEY, 25, T0), END)}
    onSave={refused}
    health={null}
    heart={null}
    sleep={null}
  />
);

async function saveAt(end: ReactElement, button: string) {
  await render(<SignedIn>{end}</SignedIn>);
  await act(async () => {});
  await fireEvent.press(screen.getByTestId(button));
}

afterEach(async () => {
  await act(async () => saveLanguageChoice("phone"));
});

test.each([
  ["a workout at the gym", gym, "gym-save"],
  ["five-a-side indoors", futsal, "indoor-save"],
  ["basketball indoors", basketball, "court-indoor-save"],
  ["a swim in a pool", pool, "pool-save"],
])("%s that cannot be kept is an activity, not a run", async (_what, end, button) => {
  await saveAt(end(), button);
  expect(screen.getByText(NOT_KEPT)).toBeOnTheScreen();
  expect(screen.getByTestId(button)).toBeEnabled();
});

test.each([
  ["it", "Questa attività non si è potuta tenere sul telefono. Riprova."],
  [
    "de",
    "Diese Aktivität konnte nicht auf dem Telefon behalten werden. Versuch es noch einmal.",
  ],
  ["es", "Esta actividad no se ha podido guardar en el teléfono. Inténtalo de nuevo."],
  ["fr", "Cette activité n'a pas pu être gardée sur le téléphone. Réessaie."],
] as const)("and so it is in the other languages: %s", async (language, sentence) => {
  await act(async () => saveLanguageChoice(language));
  await saveAt(pool(), "pool-save");
  expect(screen.getByText(sentence)).toBeOnTheScreen();
});
