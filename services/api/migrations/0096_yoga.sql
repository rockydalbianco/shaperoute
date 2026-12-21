-- A yoga session (TASK-531 part B, ADR-0426, docs/DATABASE.md): a run of the
-- activity 'yoga', with no track, as a stretching session (0079), the
-- practice it followed in the same table, stretch_sessions. No route to do
-- again and no personal best: favorites and run_bests keep their checks. An
-- outing of a group without a route is of a sport recorded outdoors (0090):
-- group_runs_activity_check stays as it is, as for the gym and the
-- stretching.
-- A migration already in main is never edited: write the next one.

-- The check of runs is read back and widened, not written out again, as
-- 0079 does: the activities before stay, in their order, the new one after
-- them, whichever migration widened it last.
DO $$
DECLARE
    kept text[];
BEGIN
    SELECT array_agg(quoted.value[1])
      INTO kept
      FROM pg_constraint,
           regexp_matches(pg_get_constraintdef(oid), '''([a-z_]+)''', 'g')
               AS quoted(value)
     WHERE conname = 'runs_activity_check';
    IF kept IS NULL THEN
        RAISE EXCEPTION 'runs_activity_check lists no activity';
    END IF;
    ALTER TABLE runs DROP CONSTRAINT runs_activity_check;
    EXECUTE format(
        'ALTER TABLE runs ADD CONSTRAINT runs_activity_check'
        ' CHECK (activity IN (%s))',
        (SELECT string_agg(quote_literal(name), ', ' ORDER BY position)
           FROM (SELECT name, min(position) AS position
                   FROM unnest(kept || ARRAY['yoga'])
                        WITH ORDINALITY AS listed(name, position)
                  GROUP BY name) AS once)
    );
END
$$;

-- A workout at the gym (0047), a swim in a pool (0053) and a stretching
-- session (0079) go without a track; a yoga session does too. Every other
-- run keeps its own.
ALTER TABLE runs DROP CONSTRAINT runs_track_check;
ALTER TABLE runs
    ADD CONSTRAINT runs_track_check
        CHECK (
            track IS NOT NULL
            OR activity IN ('gym', 'swimming', 'stretching', 'yoga')
        );
