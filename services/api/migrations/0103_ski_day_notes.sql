-- A day of skiing's rating and après-ski, when the skier shares them
-- (TASK-549 part G, ADR-0433, docs/DATABASE.md). A migration already in
-- main is never edited: write the next one.

-- The phone keeps them for itself (ski/dayNotesStore.ts, part E); the
-- server has them only for a day the skier chose to share them on (the
-- user's choice of 2026-12-04: off by default, no drinks), written by PUT
-- /me/activities/{key}/ski-notes and cleared by DELETE: both NULL is a day
-- not shared. They count only on the evenings' leaderboard of GET
-- /me/ski-evenings-board, among whom one follows, on published days.
--
-- The columns have no default, so adding them does not rewrite the table;
-- and the check is NOT VALID, so it does not read the table either: it
-- holds for every row written from now on, and every row of before has no
-- rating, which it allows. Each migration is one transaction, so a
-- VALIDATE here would read the whole of runs under the lock of the ALTER.
ALTER TABLE runs
    ADD COLUMN ski_rating smallint,
    ADD COLUMN ski_apres boolean,
    ADD CONSTRAINT runs_ski_rating_check
        CHECK (ski_rating BETWEEN 1 AND 5) NOT VALID;
