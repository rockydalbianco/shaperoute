import { useEffect, useRef } from "react";

import type { Track } from "../navigation/trackRecorder";
import { thresholdsOf, useVarioPrefs, VOLUME_LEVEL } from "./varioPrefs";
import { playTone, stopTones } from "./varioSound";
import { SOUND_STALE_MS, soundClimbOf, toneFor, type VarioTone } from "./varioTone";

/**
 * The vario's sound while a flight is recorded (TASK-479 part C,
 * ADR-0388): in the air, with the recording going and the sound on, the
 * tone of the climb of the moment, worked out again at every fix. Once the
 * fixes stop it goes quiet by a timer set at each fix (TASK-534 part C),
 * not by a clock ticking every second: in pocket mode no clock ticks.
 * Held by the recording, not by the flight screen: it plays with the
 * screen closed or off too.
 */
export function useVarioSound({
  track,
  nowMs,
  sounding,
}: {
  track: Track;
  nowMs: number;
  /** In the air, recording, not paused. */
  sounding: boolean;
}): void {
  const prefs = useVarioPrefs();
  const previous = useRef<VarioTone>(null);
  const on = sounding && prefs.on;
  useEffect(() => {
    const climb = on ? soundClimbOf(track, nowMs) : null;
    const tone = on ? toneFor(climb, thresholdsOf(prefs), previous.current) : null;
    previous.current = tone;
    const volume = VOLUME_LEVEL[prefs.volume];
    playTone(tone, volume);
    const last = track.fixes[track.fixes.length - 1];
    if (tone === null || last === undefined) {
      return;
    }
    // Quiet as soon as the last fix is too old to tell the climb of now.
    const timer = setTimeout(
      () => {
        previous.current = null;
        playTone(null, volume);
      },
      Math.max(0, last.timeMs + SOUND_STALE_MS - nowMs) + 1,
    );
    return () => clearTimeout(timer);
  }, [on, track, nowMs, prefs]);
  // Silence when the recording's screen goes.
  useEffect(() => stopTones, []);
}
