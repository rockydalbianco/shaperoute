-- The pitch of a football or five-a-side match (TASK-552 part B5a,
-- ADR-0436, part 0 choice 7; docs/DATABASE.md): the rectangle the heat map
-- of the track is drawn on, from OpenStreetMap or from two taps on its
-- corners. {"corners": [[lat, lon] x 4], "source": "osm" | "taps"}; the API
-- checks the corners and the sides (matches.py). A migration already in
-- main is never edited: write the next one.
--
-- As 0103: the column has no default, so adding it does not rewrite the
-- table, and every match of before keeps no pitch (NULL); the check is NOT
-- VALID, so it does not read the table either: it holds for every row
-- written from now on, and every row of before is NULL, which it allows.
-- Each migration is one transaction, so a VALIDATE here would read the
-- whole table under the lock of the ALTER.
ALTER TABLE run_matches
    ADD COLUMN pitch jsonb,
    ADD CONSTRAINT run_matches_pitch_check
        CHECK (pitch IS NULL OR jsonb_typeof(pitch) = 'object') NOT VALID;
