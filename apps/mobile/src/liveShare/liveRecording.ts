/**
 * The recordings a live can be of (TASK-592): one with a track (every outing,
 * and the matches on a field), a workout at the gym, a swim in a pool. Two
 * can be under way at once: a workout made small (TASK-633) goes on under a
 * run. A live is of the one it was started in: only that one gives it numbers
 * and points, and only its end ends it.
 */
export type LiveRecording = "track" | "gym" | "pool";
