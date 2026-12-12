import { Platform } from "react-native";

import {
  filesOn,
  linkOn,
  WATCH_EVENTS,
  WATCH_NATIVE_MODULE,
  WEAR_NATIVE_MODULE,
  type WatchEmitter,
  type WatchNative,
} from "./watchLink";
import type { WatchMessage } from "./watchMessages";

// The phone's side of WatchConnectivity (TASK-370 part A3): a fake native
// module with the names of react-native-watch-connectivity 2.0.0.

type Listener = (body: unknown) => void;

function fakeNative(context: object | null = null, queued: object = {}) {
  const listeners = new Map<string, Set<Listener>>();
  const native = {
    sendMessage: jest.fn((_message: object) => Promise.resolve({})),
    replyToMessageWithId: jest.fn(),
    transferUserInfo: jest.fn(),
    getApplicationContext: jest.fn(() => Promise.resolve(context)),
    getIsPaired: jest.fn(() => Promise.resolve(true)),
    getIsWatchAppInstalled: jest.fn(() => Promise.resolve(true)),
    getQueuedFiles: jest.fn(() => Promise.resolve(queued)),
    dequeueFile: jest.fn((_ids: string[]) => {}),
    addListener: jest.fn(),
    removeListeners: jest.fn(),
  } satisfies WatchNative;
  const emitter: WatchEmitter = {
    addListener(event, listener) {
      const set = listeners.get(event) ?? new Set<Listener>();
      set.add(listener);
      listeners.set(event, set);
      return { remove: () => set.delete(listener) };
    },
  };
  const emit = (event: string, body: unknown) =>
    listeners.get(event)?.forEach((listener) => listener(body));
  const count = () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0);
  return { native, emitter, emit, count };
}

const PAUSE: WatchMessage = { type: "command", command: "pause", from: "phone", at: 5 };
const STATE = {
  v: 1,
  type: "state",
  phase: "running",
  activity: "running",
  from: "watch",
  at: 9,
  movingMs: 1000,
  distanceM: 4.5,
};

/** Lets the promises already resolved run their callbacks. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

test("a message is sent with its version, and a watch that is not there is no error", async () => {
  const { native, emitter } = fakeNative();
  native.sendMessage.mockImplementationOnce(() =>
    Promise.reject(new Error("not reachable")),
  );
  const link = linkOn(native, emitter);
  link.send(PAUSE);
  await settle();
  expect(native.sendMessage).toHaveBeenCalledWith({ v: 1, ...PAUSE });
});

test("what the watch keeps goes as user info", async () => {
  const { native, emitter } = fakeNative();
  const link = linkOn(native, emitter);
  link.transfer({ type: "settings", units: "mi", at: 3 });
  await settle();
  expect(native.transferUserInfo).toHaveBeenCalledWith({
    v: 1,
    type: "settings",
    units: "mi",
    at: 3,
  });
  native.transferUserInfo.mockImplementationOnce(() => {
    throw new Error("no session");
  });
  expect(() => link.transfer({ type: "settings", units: "km", at: 4 })).not.toThrow();
  await settle();
});

const END: WatchMessage = { type: "command", command: "end", from: "phone", at: 6 };

test("an end the watch did not hear goes in the queue, with its time (TASK-586 B2)", async () => {
  const { native, emitter } = fakeNative();
  const link = linkOn(native, emitter, { queueEnd: true });
  native.sendMessage.mockImplementationOnce(() =>
    Promise.reject(new Error("not reachable")),
  );
  link.send(END);
  await settle();
  expect(native.transferUserInfo).toHaveBeenCalledWith({
    v: 1,
    type: "command",
    command: "end",
    from: "phone",
    at: 6,
  });
});

test("only an end goes in the queue, and only when it was not heard (TASK-586 B2)", async () => {
  const { native, emitter } = fakeNative();
  const link = linkOn(native, emitter, { queueEnd: true });
  // Heard: nothing more.
  link.send(END);
  await settle();
  // A pause, or a resume, delivered late could undo the runner's next one.
  native.sendMessage.mockImplementationOnce(() =>
    Promise.reject(new Error("not reachable")),
  );
  link.send(PAUSE);
  await settle();
  expect(native.transferUserInfo).not.toHaveBeenCalled();
});

test("without queueEnd an end not heard is not queued (Wear OS, older watches)", async () => {
  const { native, emitter } = fakeNative();
  const link = linkOn(native, emitter);
  native.sendMessage.mockImplementationOnce(() =>
    Promise.reject(new Error("not reachable")),
  );
  link.send(END);
  await settle();
  expect(native.transferUserInfo).not.toHaveBeenCalled();
});

test("an end is queued only to a paired watch with the app (TASK-517)", async () => {
  const { native, emitter } = fakeNative();
  const link = linkOn(native, emitter, { queueEnd: true });
  native.getIsWatchAppInstalled.mockImplementationOnce(() => Promise.resolve(false));
  native.sendMessage.mockImplementationOnce(() =>
    Promise.reject(new Error("not reachable")),
  );
  link.send(END);
  await settle();
  expect(native.transferUserInfo).not.toHaveBeenCalled();
});

test("nothing is transferred to a watch without the app, nor without a watch (TASK-517)", async () => {
  // A transfer that fails closes the app inside react-native-watch-connectivity.
  const { native, emitter } = fakeNative();
  const link = linkOn(native, emitter);
  native.getIsWatchAppInstalled.mockImplementationOnce(() => Promise.resolve(false));
  link.transfer({ type: "settings", units: "km", at: 1 });
  await settle();
  native.getIsPaired.mockImplementationOnce(() => Promise.resolve(false));
  link.transfer({ type: "settings", units: "km", at: 2 });
  await settle();
  native.getIsPaired.mockImplementationOnce(() =>
    Promise.reject(new Error("no session")),
  );
  link.transfer({ type: "settings", units: "km", at: 3 });
  await settle();
  expect(native.transferUserInfo).not.toHaveBeenCalled();
});

test("messages, the application context and user info are read; a wrong one is left out", async () => {
  const { native, emitter, emit } = fakeNative();
  const heard: WatchMessage[] = [];
  linkOn(native, emitter).listen((message) => heard.push(message));
  emit(WATCH_EVENTS.message, { v: 1, type: "heartRate", bpm: 150, at: 7 });
  emit(WATCH_EVENTS.message, { v: 2, type: "heartRate", bpm: 150, at: 7 });
  emit(WATCH_EVENTS.message, "pause");
  emit(WATCH_EVENTS.context, STATE);
  emit(WATCH_EVENTS.userInfo, {
    userInfo: { v: 1, type: "heartRate", bpm: 99, at: 8 },
    timestamp: 8,
    id: "8",
  });
  emit(WATCH_EVENTS.userInfo, null);
  await settle();
  expect(heard).toEqual([
    { type: "heartRate", bpm: 150, at: 7 },
    {
      type: "state",
      phase: "running",
      activity: "running",
      from: "watch",
      at: 9,
      movingMs: 1000,
      distanceM: 4.5,
    },
    { type: "heartRate", bpm: 99, at: 8 },
  ]);
  expect(native.replyToMessageWithId).not.toHaveBeenCalled();
});

test("a message that waits for a reply gets an empty one", () => {
  const { native, emitter, emit } = fakeNative();
  const heard: WatchMessage[] = [];
  linkOn(native, emitter).listen((message) => heard.push(message));
  emit(WATCH_EVENTS.message, { v: 1, type: "heartRate", bpm: 150, at: 7, id: "abc" });
  expect(native.replyToMessageWithId).toHaveBeenCalledWith("abc", {});
  expect(heard).toEqual([{ type: "heartRate", bpm: 150, at: 7 }]);
});

test("the application context already there is read as the link starts listening", async () => {
  const { native, emitter } = fakeNative(STATE);
  const heard: WatchMessage[] = [];
  linkOn(native, emitter).listen((message) => heard.push(message));
  await settle();
  expect(heard.map((message) => message.type)).toEqual(["state"]);
});

test("once stopped, nothing more is heard", async () => {
  const { native, emitter, emit, count } = fakeNative(STATE);
  const heard: WatchMessage[] = [];
  const stop = linkOn(native, emitter).listen((message) => heard.push(message));
  expect(count()).toBe(3);
  stop();
  emit(WATCH_EVENTS.context, STATE);
  await settle();
  expect(heard).toEqual([]);
  expect(count()).toBe(0);
});

describe("watchLink in an app with and without the native module", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function loadLink(module: object | null, os: typeof Platform.OS = "ios") {
    let made: ReturnType<typeof import("./watchLink").watchLink> | undefined;
    jest.isolateModules(() => {
      const reactNative =
        jest.requireActual<typeof import("react-native")>("react-native");
      const get = jest
        .spyOn(reactNative.TurboModuleRegistry, "get")
        .mockImplementation((name: string) =>
          name === WATCH_NATIVE_MODULE ? (module as never) : null,
        );
      jest.replaceProperty(reactNative.Platform, "OS", os);
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { watchLink } = require("./watchLink") as typeof import("./watchLink");
      made = watchLink();
      // Made once: the module is not looked for again. (On Android, loading
      // expo to look for the Wear OS module looks up its own modules.)
      expect(watchLink()).toBe(made);
      expect(
        get.mock.calls.filter(([name]) => name === WATCH_NATIVE_MODULE).length,
      ).toBeLessThanOrEqual(1);
    });
    return made;
  }

  test("without it (Expo Go, every build before the watch's) there is no link", () => {
    expect(loadLink(null)).toBeNull();
  });

  test("on Android without the Wear OS module (every build before the Wear one) there is no link", () => {
    // Even with Apple's module there, as before TASK-527 A3.
    expect(loadLink(fakeNative().native, "android")).toBeNull();
  });

  test("on Android with the Wear OS module the link sends and listens through it", async () => {
    const { native, emitter, emit } = fakeNative();
    // An Expo module sends its own events.
    const wear = { ...native, addListener: emitter.addListener };
    let made: ReturnType<typeof import("./watchLink").watchLink> | undefined;
    jest.isolateModules(() => {
      jest.doMock("expo", () => ({
        requireOptionalNativeModule: (name: string) =>
          name === WEAR_NATIVE_MODULE ? wear : null,
      }));
      const reactNative =
        jest.requireActual<typeof import("react-native")>("react-native");
      jest.replaceProperty(reactNative.Platform, "OS", "android");
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { watchLink } = require("./watchLink") as typeof import("./watchLink");
      made = watchLink();
    });
    jest.dontMock("expo");
    expect(made).not.toBeNull();
    made?.transfer({ type: "settings", units: "km", at: 1 });
    await settle();
    expect(wear.transferUserInfo).toHaveBeenCalledTimes(1);
    // Wear OS does not leave out an old workout's «end» yet: not queued.
    wear.sendMessage.mockImplementationOnce(() =>
      Promise.reject(new Error("not reachable")),
    );
    made?.send(END);
    await settle();
    expect(wear.transferUserInfo).toHaveBeenCalledTimes(1);
    const heard: unknown[] = [];
    made?.listen((message) => heard.push(message));
    emit(WATCH_EVENTS.message, { v: 1, type: "heartRate", bpm: 150, at: 7 });
    expect(heard).toEqual([{ type: "heartRate", bpm: 150, at: 7 }]);
  });

  test("with it the link sends through the module", async () => {
    const { native } = fakeNative();
    const link = loadLink(native);
    expect(link).not.toBeNull();
    link?.transfer({ type: "settings", units: "km", at: 1 });
    await settle();
    expect(native.transferUserInfo).toHaveBeenCalledTimes(1);
    // The Apple Watch leaves out an old workout's «end»: queued.
    native.sendMessage.mockImplementationOnce(() =>
      Promise.reject(new Error("not reachable")),
    );
    link?.send(END);
    await settle();
    expect(native.transferUserInfo).toHaveBeenCalledTimes(2);
  });
});

test("the watch is ready only when it is paired and has the app", async () => {
  const { native, emitter } = fakeNative();
  const link = linkOn(native, emitter);
  await expect(link.ready()).resolves.toBe(true);
  native.getIsWatchAppInstalled.mockImplementationOnce(() => Promise.resolve(false));
  await expect(link.ready()).resolves.toBe(false);
  native.getIsPaired.mockImplementationOnce(() => Promise.resolve(false));
  await expect(link.ready()).resolves.toBe(false);
  native.getIsPaired.mockImplementationOnce(() =>
    Promise.reject(new Error("no session")),
  );
  await expect(link.ready()).resolves.toBe(false);
});

test("a file of the watch is heard, those that came before too, and given back when done", async () => {
  const before = {
    id: "1",
    timestamp: 1,
    url: "file:///docs/FilesReceived/workout-1.json",
    metadata: { type: "track", v: 1 },
  };
  const { native, emitter, emit, count } = fakeNative(null, { "1": before });
  const files = filesOn(native, emitter);
  const heard: unknown[] = [];
  const stop = files.listen((file) => heard.push(file));
  await settle();
  emit(WATCH_EVENTS.file, { id: "2", url: "file:///docs/b.json", metadata: null });
  emit(WATCH_EVENTS.file, { id: 3 });
  expect(heard).toEqual([
    { id: "1", url: before.url, metadata: { type: "track", v: 1 } },
    { id: "2", url: "file:///docs/b.json", metadata: {} },
  ]);
  files.done("1");
  expect(native.dequeueFile).toHaveBeenCalledWith(["1"]);
  stop();
  expect(count()).toBe(0);
});
