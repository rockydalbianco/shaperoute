-- A round of golf (TASK-552 part C1, ADR-0436, docs/DATABASE.md): the run
-- keeps its track, its time and its metres as any run; the scorecard goes
-- in a table of its own, one row a run, and leaves with it. A migration
-- already in main is never edited: write the next one.
--
-- Only a new table: no table of before changes, so an API of before
-- writes and reads what it did.
--
-- The holes played, one object each, as the player marked them:
-- [{"number": 1, "par": 4, "strokes": 5, "putts": 2, "fairway_hit": true}]
-- with "fairway_hit" null when not marked and always on a par 3. The API
-- checks what a check here cannot: each hole once, putts within the
-- strokes, no more holes than the round (golf_rounds.py).
CREATE TABLE run_golf_rounds (
    run_id bigint PRIMARY KEY REFERENCES runs (id) ON DELETE CASCADE,
    holes_count smallint NOT NULL CHECK (holes_count IN (9, 18)),
    course_name text CHECK (
        char_length(course_name) BETWEEN 1 AND 80
        AND course_name !~ '[[:cntrl:]]'
    ),
    course_osm text CHECK (course_osm ~ '^(way|relation)/[0-9]{1,15}$'),
    holes jsonb NOT NULL DEFAULT '[]' CHECK (
        jsonb_typeof(holes) = 'array' AND jsonb_array_length(holes) <= 18
    ),
    updated_at timestamptz NOT NULL
);
