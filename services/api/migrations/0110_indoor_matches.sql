-- A match indoors (TASK-552 part B6a, ADR-0436, docs/DATABASE.md): a run of
-- football, five-a-side, basketball, tennis or padel played where the GPS
-- does not reach, saved without a track by PUT /me/indoor-matches/{key}
-- (indoor_matches.py), its metres estimated from the steps the phone or the
-- watch wrote in Health. Its match stays in run_matches (0102), without a
-- pitch. Golf is always played outdoors: it keeps its track. No route, no
-- personal best, no outing of a group: their checks stay as they are.
-- A migration already in main is never edited: write the next one.

-- The check of the track is read back and widened, not written out again,
-- as 0096 widens the check of the activities: what goes without a track
-- before stays, in its order, the new ones after it, whichever migration
-- widened it last. The rows already kept all pass it: it only lets more in.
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
        ' CHECK (track IS NOT NULL OR activity IN (%s))',
        (SELECT string_agg(quote_literal(name), ', ' ORDER BY position)
           FROM (SELECT name, min(position) AS position
                   FROM unnest(
                            kept
                            || ARRAY['football', 'futsal', 'basketball',
                                     'tennis', 'padel']
                        ) WITH ORDINALITY AS listed(name, position)
                  GROUP BY name) AS once)
    );
END
$$;
