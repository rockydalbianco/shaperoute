-- The heat map of a football or five-a-side match (TASK-552 part B5d,
-- ADR-0436; docs/DATABASE.md): the seconds spent in each of the 12 x 8
-- zones of its pitch, worked out by the app at the end of the match from
-- the fixes and their times, within the halves: the activity page gets the
-- track short and without its times, so it draws this, the same map the
-- end of the match showed. Row by row from the top as the app draws the
-- pitch, each row along the long side. Never without a pitch; the API checks the zones (matches.py). A
-- migration already in main is never edited: write the next one.
--
-- As 0105: no default, so adding the column does not rewrite the table,
-- and every match of before keeps no heat map (NULL); the checks are NOT
-- VALID, so they do not read the table: they hold for every row written
-- from now on, and every row of before is NULL, which they allow.
ALTER TABLE run_matches
    ADD COLUMN heat integer[],
    ADD CONSTRAINT run_matches_heat_check
        CHECK (heat IS NULL OR (cardinality(heat) = 96 AND pitch IS NOT NULL))
        NOT VALID;
