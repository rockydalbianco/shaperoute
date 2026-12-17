-- When each point of a live reached the server, and an index for the map's
-- looks back (TASK-592, ADR-0456, docs/DATABASE.md). A migration already in
-- main is never edited: write the next one.

-- `at` is the phone's clock; `received_at` the server's, when the update
-- that carried the point came. Written by the server only (live_shares.py),
-- never from a request. A point that reached the server more than five
-- minutes ago was taken more than five minutes ago, whatever the phone's
-- clock says: the map gives strangers only such points (live_map.py). The
-- points already there get the time of this migration: the shares they
-- belong to are long over. A default that is not volatile is kept in the
-- catalogue: the table is not rewritten.
ALTER TABLE live_share_points
    ADD COLUMN received_at timestamptz NOT NULL DEFAULT now();

-- The map's four looks back take, for a share, the latest point by the
-- phone's clock up to a time: one index step each, instead of walking the
-- points back from the newest.
CREATE INDEX live_share_points_share_at ON live_share_points (share_id, at, id);
