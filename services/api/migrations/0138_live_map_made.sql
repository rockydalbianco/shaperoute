-- «Nobody» in the middle of an activity takes the person off the followers'
-- Feed too (TASK-592, the user's choice 28, ADR-0456, docs/DATABASE.md):
-- whether the app made the live for the map, by itself, at the start of the
-- activity. PUT /me/live-shares/{id}/map writes it, PUT /me/live-map reads
-- it (live_map.py). False for the rows already there: a live nobody said
-- was made for the map is never stopped by the map. A migration already in
-- main is never edited: write the next one.

-- A constant default rewrites nothing: the lock is short, and not waited
-- for behind a long transaction.
SET LOCAL lock_timeout = '5s';

ALTER TABLE live_map_shares
    ADD COLUMN made_for_map boolean NOT NULL DEFAULT false;
