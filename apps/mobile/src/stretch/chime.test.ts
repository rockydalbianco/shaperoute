import { STRETCH_AUDIO } from "../voice/runAudio";

// TASK-535 part C (O9; the user's choice of 2026-12-04): the stretching's
// sounds, and the gym's rest bell that rings through them, ask for the
// stretching's sound first: heard with the silent switch on, mixed with
// the music.

const order: string[] = [];
const mockPlayer = {
  seekTo: jest.fn(async () => {}),
  play: jest.fn(() => {
    order.push("play");
  }),
};
const mockCreate = jest.fn(() => mockPlayer);
jest.mock("expo-audio", () => ({ createAudioPlayer: mockCreate }));

const mockExpoAudio = {
  setAudioModeAsync: jest.fn(async (mode: unknown) => {
    order.push(`mode ${JSON.stringify(mode)}`);
  }),
  setIsAudioActiveAsync: jest.fn(async () => {}),
};
jest.mock("expo", () => ({
  requireOptionalNativeModule: (name: string) =>
    name === "ExpoAudio" ? mockExpoAudio : null,
}));
jest.mock("expo-speech", () => ({ speak: jest.fn(), isSpeakingAsync: jest.fn() }));

/** chime.ts and runAudio.ts as when the app starts: no player, no mode. */
function fresh(): {
  chime: typeof import("./chime");
  audio: typeof import("../voice/runAudio");
} {
  let chime: typeof import("./chime") | undefined;
  let audio: typeof import("../voice/runAudio") | undefined;
  jest.isolateModules(() => {
    // Required here, each test its own: the players and the mode are kept
    // in the modules.
    /* eslint-disable @typescript-eslint/no-require-imports */
    chime = require("./chime") as typeof import("./chime");
    audio = require("../voice/runAudio") as typeof import("../voice/runAudio");
    /* eslint-enable @typescript-eslint/no-require-imports */
  });
  return { chime: chime!, audio: audio! };
}

/** The promises started have run. */
async function settled(): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve();
  }
}

beforeEach(() => {
  order.length = 0;
  jest.clearAllMocks();
});

test("the first sound asks for the stretching's sound before it plays", async () => {
  const { chime } = fresh();
  chime.tick();
  await settled();
  expect(order).toEqual([`mode ${JSON.stringify(STRETCH_AUDIO)}`, "play"]);
  // Asked once: the next sounds just play.
  chime.chime();
  chime.tick();
  await settled();
  expect(mockExpoAudio.setAudioModeAsync).toHaveBeenCalledTimes(1);
  expect(mockPlayer.play).toHaveBeenCalledTimes(3);
});

test("while a run holds the sound, they stay silent and leave its mode alone", async () => {
  const { chime, audio } = fresh();
  audio.startRunAudio();
  await settled();
  mockExpoAudio.setAudioModeAsync.mockClear();
  chime.chime();
  await settled();
  expect(mockPlayer.play).not.toHaveBeenCalled();
  expect(mockExpoAudio.setAudioModeAsync).not.toHaveBeenCalled();
  // After the run they ring again, in their own mode.
  audio.endRunAudio();
  await settled();
  chime.chime();
  await settled();
  expect(mockPlayer.play).toHaveBeenCalledTimes(1);
  expect(mockExpoAudio.setAudioModeAsync).toHaveBeenLastCalledWith(STRETCH_AUDIO);
});

test("a phone that cannot make a player goes on in silence", async () => {
  mockCreate.mockImplementationOnce(() => {
    throw new Error("no audio");
  });
  const { chime } = fresh();
  chime.tick();
  await settled();
  chime.tick();
  await settled();
  expect(mockPlayer.play).not.toHaveBeenCalled();
});
