import {
  type EmitterSubscription,
  NativeEventEmitter,
  type NativeModule,
  Platform,
  TurboModuleRegistry,
} from "react-native";

import {
  decodeWatchMessage,
  encodeWatchMessage,
  type WatchMessage,
} from "./watchMessages";

/**
 * The phone's side of WatchConnectivity (TASK-370 part A3, ADR-0314): the
 * Apple Watch app's messages both ways. It talks to the native module of
 * react-native-watch-connectivity 2.0.0 by its names (the module
 * `WatchConnectivity`, its methods and events, read in the package's
 * `src/NativeWatchConnectivity.ts` and `ios/WatchConnectivity.mm`), without
 * the package: 2.0.0 throws as it is imported in an app without its native
 * part (`TurboModuleRegistry.getEnforcing`), which is every build until the
 * watch's own, the 1.1 (A-flip). There, and in Expo Go, in a test, the link
 * is null and nothing happens.
 *
 * On Android the same link reaches a Wear OS watch (TASK-527 part A3,
 * ADR-0423) through the Expo module «WearLink» (targets/wear/phone), which
 * has the same methods and events on the Data Layer. It is in the Android
 * build only from the Wear build on: before, and in Expo Go, it is not
 * there and the link is null, as it always was on Android.
 */

/** The package's native module (react-native-watch-connectivity 2.0.0). */
export const WATCH_NATIVE_MODULE = "WatchConnectivity";

/** The Wear OS module on Android (targets/wear/phone, TASK-527 A3). */
export const WEAR_NATIVE_MODULE = "WearLink";

/** The package's events, as its native module sends them. */
export const WATCH_EVENTS = {
  /** A message: the fields, with an `id` when the watch waits for a reply. */
  message: "WatchReceiveMessage",
  /** The watch's application context: where its workout is. */
  context: "WatchApplicationContextReceived",
  /** User info: `{ userInfo, timestamp, id }`. */
  userInfo: "WatchUserInfoReceived",
  /** A file the watch sent (part B3c): `{ id, timestamp, url, metadata }`,
   * the file copied into the app's documents. */
  file: "WatchFileReceived",
} as const;

/** What the phone uses of the native module. */
export type WatchNative = {
  /** Resolves with the watch's reply; rejects when the watch is not there. */
  sendMessage(message: object): Promise<object>;
  replyToMessageWithId(messageId: string, message: object): void;
  transferUserInfo(userInfo: object): void;
  /** The context last sent: the package sends back each one it receives,
   * so this is the watch's last one. */
  getApplicationContext(): Promise<object | null>;
  /** Whether an Apple Watch is paired, and has the MuW app (part B3a). */
  getIsPaired(): Promise<boolean>;
  getIsWatchAppInstalled(): Promise<boolean>;
  /** The files received while nobody listened, by id (part B3c). */
  getQueuedFiles(): Promise<object>;
  /** Files done with: not given again. */
  dequeueFile(ids: string[]): void;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
};

/** The events of the native module, as NativeEventEmitter gives them. */
export type WatchEmitter = {
  addListener(event: string, listener: (body: unknown) => void): { remove(): void };
};

export type WatchLink = {
  /** Now, while the watch app is open; left out when it is not. */
  send(message: WatchMessage): void;
  /** Queued, and delivered also later: what the watch has to keep. */
  transfer(message: WatchMessage): void;
  /** The watch's messages, its application context (the one there already
   * too) and its user info, already read: one that does not read is left
   * out, as the messages' rules say. Returns the function that stops. */
  listen(onMessage: (message: WatchMessage) => void): () => void;
  /** Whether a watch is paired and has the app, so that what is sent to
   * it arrives (part B3a: «Send to watch» shows only then). Never throws. */
  ready(): Promise<boolean>;
};

/** The files the watch sends (part B3c): a finished workout. */
export type WatchFiles = {
  /** Each file, those that came before too; `done` with each once kept.
   * Returns the function that stops. */
  listen(onFile: (file: WatchFile) => void): () => void;
  done(fileId: string): void;
};

/** A file the watch sent, copied into the app's documents. */
export type WatchFile = { id: string; url: string; metadata: Record<string, unknown> };

/** The file in an event's body; null when it is not one. */
export function watchFileOf(body: unknown): WatchFile | null {
  if (!isFields(body)) {
    return null;
  }
  const { id, url, metadata } = body;
  if (typeof id !== "string" || typeof url !== "string") {
    return null;
  }
  return { id, url, metadata: isFields(metadata) ? metadata : {} };
}

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export type LinkOptions = {
  /** An «end» the watch did not hear goes again in the queue (TASK-586 B2,
   * ADR-0457): only to a watch that leaves out an old workout's commands,
   * the Apple Watch from its build with TASK-586; Wear OS does not yet. */
  queueEnd?: boolean;
};

/** The link on `native`, whose events come from `emitter`. */
export function linkOn(
  native: WatchNative,
  emitter: WatchEmitter,
  { queueEnd = false }: LinkOptions = {},
): WatchLink {
  const read = (onMessage: (message: WatchMessage) => void, value: unknown) => {
    const result = decodeWatchMessage(value);
    if (result.ok) {
      onMessage(result.message);
    }
  };
  const ready = async (): Promise<boolean> => {
    try {
      return (await native.getIsPaired()) && (await native.getIsWatchAppInstalled());
    } catch {
      return false;
    }
  };
  const transfer = (message: WatchMessage) => {
    // Only to a paired watch that has the app (TASK-517): a transfer that
    // fails makes react-native-watch-connectivity 2.0.0 build its error
    // event with a nil user info, an exception that closes the app; with
    // no app on the watch every transfer fails, at each activity start.
    const encoded = encodeWatchMessage(message);
    void ready().then((ok) => {
      if (!ok) {
        return;
      }
      try {
        native.transferUserInfo(encoded);
      } catch {
        // No session (no watch paired): nothing to keep.
      }
    });
  };
  return {
    send(message) {
      // Not there, or not answering: the watch hears the next one. But an
      // «end» lost would leave the watch recording for hours: it goes in
      // the queue, and the watch takes it when it can, for that workout
      // only (its `at`).
      native.sendMessage(encodeWatchMessage(message)).catch(() => {
        if (queueEnd && message.type === "command" && message.command === "end") {
          transfer(message);
        }
      });
    },
    transfer,
    listen(onMessage) {
      let open = true;
      const subscriptions = [
        emitter.addListener(WATCH_EVENTS.message, (body) => {
          if (!isFields(body)) {
            return;
          }
          const { id, ...fields } = body;
          if (typeof id === "string") {
            // The watch waits for a reply: an empty one.
            native.replyToMessageWithId(id, {});
          }
          read(onMessage, fields);
        }),
        emitter.addListener(WATCH_EVENTS.context, (body) => read(onMessage, body)),
        emitter.addListener(WATCH_EVENTS.userInfo, (body) => {
          if (isFields(body)) {
            read(onMessage, body.userInfo);
          }
        }),
      ];
      native
        .getApplicationContext()
        .then((context) => {
          if (open && context !== null) {
            read(onMessage, context);
          }
        })
        .catch(() => {});
      return () => {
        open = false;
        for (const subscription of subscriptions) {
          subscription.remove();
        }
      };
    },
    ready,
  };
}

/** The files of the watch on `native`, whose events come from `emitter`. */
export function filesOn(native: WatchNative, emitter: WatchEmitter): WatchFiles {
  return {
    listen(onFile) {
      let open = true;
      const subscription = emitter.addListener(WATCH_EVENTS.file, (body) => {
        const file = watchFileOf(body);
        if (file !== null) {
          onFile(file);
        }
      });
      native
        .getQueuedFiles()
        .then((queued) => {
          if (!open || !isFields(queued)) {
            return;
          }
          for (const body of Object.values(queued)) {
            const file = watchFileOf(body);
            if (file !== null) {
              onFile(file);
            }
          }
        })
        .catch(() => {});
      return () => {
        open = false;
        subscription.remove();
      };
    },
    done(fileId) {
      try {
        native.dequeueFile([fileId]);
      } catch {
        // No session: nothing kept to give again.
      }
    },
  };
}

/** An Expo module: it sends its events itself. */
type WearNative = WatchNative & {
  addListener(event: string, listener: (body: unknown) => void): { remove(): void };
};

/** The native module and its events, in an app built with it; null
 * otherwise. */
function watchNative(): { native: WatchNative; emitter: WatchEmitter } | null {
  if (Platform.OS === "android") {
    const wear = wearNative();
    return wear === null
      ? null
      : {
          native: wear,
          emitter: {
            addListener: (event, listener) => wear.addListener(event, listener),
          },
        };
  }
  if (Platform.OS !== "ios") {
    return null;
  }
  let native: WatchNative | null;
  try {
    native = TurboModuleRegistry.get(WATCH_NATIVE_MODULE) as WatchNative | null;
  } catch {
    return null;
  }
  if (native === null) {
    return null;
  }
  const events = new NativeEventEmitter(native as unknown as NativeModule);
  const emitter: WatchEmitter = {
    addListener: (event, listener): EmitterSubscription =>
      events.addListener(event, listener),
  };
  return { native, emitter };
}

/** The Wear OS module on Android; null in a build without it. `expo` is
 * loaded here, on Android only, so that the iPhone's link loads as before. */
function wearNative(): WearNative | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require("expo") as typeof import("expo");
    return requireOptionalNativeModule<WearNative>(WEAR_NATIVE_MODULE);
  } catch {
    return null;
  }
}

let link: WatchLink | null | undefined;
let files: WatchFiles | null = null;

/** The link to the watch, made at its first use; null in an app without
 * the native module. */
export function watchLink(): WatchLink | null {
  if (link === undefined) {
    const found = watchNative();
    if (found === null) {
      link = null;
    } else {
      // Only the Apple Watch leaves out an old workout's «end» (TASK-586).
      link = linkOn(found.native, found.emitter, { queueEnd: Platform.OS === "ios" });
      files = filesOn(found.native, found.emitter);
    }
  }
  return link;
}

/** The files the watch sends, on the same native module; null without it. */
export function watchFiles(): WatchFiles | null {
  watchLink();
  return files;
}
