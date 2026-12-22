-- A warm-up set (TASK-623 part B1, ADR-0484, docs/API.md «Gym»): marked by
-- the runner with «Warm-up» before the sets of an exercise with the bar.
-- It is kept and shown with the workout, but it counts for no record, no
-- volume, no level and no leaderboard (gym_history.py, gym_levels.py,
-- gym_leaderboard.py skip it).
--
-- Only adding: every set of before is no warm-up, and an app that does not
-- send the mark writes none. No row is rewritten (a constant default).
-- A migration already in main is never edited: write the next one.

ALTER TABLE gym_sets
    ADD COLUMN warmup boolean NOT NULL DEFAULT false;
