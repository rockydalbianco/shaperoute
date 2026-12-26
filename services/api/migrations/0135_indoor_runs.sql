-- A run, a walk or a ride indoors added from Apple Health (TASK-672 part
-- S2, ADR-0489, docs/DATABASE.md): a workout on a treadmill or an indoor
-- bike that another app or a watch saved without a route, kept without a
-- track by PUT /me/indoor-runs/{key} (indoor_runs.py), always as an imported
-- run (`source` `file`). No new table and no new column: the metres, the
-- seconds and the heart rate are the run's own.
-- A migration already in main is never edited: write the next one.

-- The check of the track is read back and widened, not written out again,
-- as 0110 widens it for the matches indoors: what goes without a track
-- before stays, in its order, the three after it, whichever migration
-- widened it last. Run twice it changes nothing: a name already there is
-- kept once.
--
-- The lock: dropping and adding the check takes ACCESS EXCLUSIVE on runs for
-- the time of the statement. The check is added NOT VALID, so the table is
-- not read under that lock: the rows already kept all pass it, since it
-- only lets more in, and every new row is checked as with a valid one. It
-- is not validated here: the runner applies a file in one transaction
-- (db.py), and VALIDATE in the same one would hold the lock through the
-- scan it is meant to spare, as 0100, 0103, 0105 and 0106 say of theirs.
-- With a lock already waiting on runs it gives up after five seconds
-- instead of queueing every request behind it: run it again.
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
    kept text[];
BEGIN
    SELECT array_agg(quoted.value[1])
      INTO kept
      FROM pg_constraint,
           regexp_matches(pg_get_constraintdef(oid), '''([a-z_]+)''', 'g')
               AS quoted(value)
     WHERE conname = 'runs_track_check';
    IF kept IS NULL THEN
        RAISE EXCEPTION 'runs_track_check lists no activity';
    END IF;
    ALTER TABLE runs DROP CONSTRAINT runs_track_check;
    EXECUTE format(
        'ALTER TABLE runs ADD CONSTRAINT runs_track_check'
        ' CHECK (track IS NOT NULL OR activity IN (%s)) NOT VALID',
        (SELECT string_agg(quote_literal(name), ', ' ORDER BY position)
           FROM (SELECT name, min(position) AS position
                   FROM unnest(
                            kept || ARRAY['running', 'walking', 'cycling']
                        ) WITH ORDINALITY AS listed(name, position)
                  GROUP BY name) AS once)
    );
END
$$;
