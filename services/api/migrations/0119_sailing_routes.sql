-- Sailing draws shapes (TASK-533 part G2b, ADR-0428 and ADR-0448,
-- docs/DATABASE.md): a route under sail is kept as a favorite as 'sailing'.
-- Runs and group runs take it since the outings under sail recorded without
-- a shape (0095); a group run of a sailing route is one of those with its
-- line. As the other water sports it has no personal best: run_bests keeps
-- its check as it is. Only a check widened: the rows already there all
-- pass it, and an app that does not read `sail_routes` is never sent one of
-- these favorites (reads.py). A migration already in main is never edited:
-- write the next one.

-- The check is read back and widened, not written out again, as 0068 does:
-- the activities before stay, in their order, the new one after them.
DO $$
DECLARE
    kept text[];
BEGIN
    SELECT array_agg(quoted.value[1])
      INTO kept
      FROM pg_constraint,
           regexp_matches(pg_get_constraintdef(oid), '''([a-z_]+)''', 'g')
               AS quoted(value)
     WHERE conname = 'favorites_activity_check';
    IF kept IS NULL THEN
        RAISE EXCEPTION 'favorites_activity_check lists no activity';
    END IF;
    ALTER TABLE favorites DROP CONSTRAINT favorites_activity_check;
    EXECUTE format(
        'ALTER TABLE favorites ADD CONSTRAINT favorites_activity_check'
        ' CHECK (activity IN (%s))',
        (SELECT string_agg(quote_literal(name), ', ' ORDER BY position)
           FROM (SELECT name, min(position) AS position
                   FROM unnest(kept || ARRAY['sailing'])
                        WITH ORDINALITY AS listed(name, position)
                  GROUP BY name) AS once)
    );
END
$$;
