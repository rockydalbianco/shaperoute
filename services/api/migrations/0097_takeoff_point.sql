-- The takeoff point of each saved flight, so that the history of a takeoff
-- finds its flights on an index instead of reading every track (TASK-544
-- part A, ADR-0430, docs/DATABASE.md). A migration already in main is
-- never edited: write the next one.

-- Where a paragliding run leaves the ground: the first point of its first
-- part in the air, else the first point of its track (flight_takeoffs.py,
-- the same rule as flight_legs.air_legs). NULL for every other run and for
-- a flight without a track. Written by the API when a run is saved, when
-- its flight parts are saved and when its sport changes; the runs saved
-- before are filled by `python -m shaperoute_api.flight_takeoffs`.
-- Nullable with no default: adding it rewrites nothing.
ALTER TABLE runs ADD COLUMN takeoff_point geography(Point, 4326);

-- Only the flights: every other run stays out of the index.
CREATE INDEX runs_takeoff_point ON runs USING gist (takeoff_point)
    WHERE takeoff_point IS NOT NULL;

-- The sites of a box of the map (flying_sites.sites_in) filter on
-- `point::geometry`, which the index on the geography of 0086 does not
-- serve: an index on the same expression, so the query and its answers
-- stay as they are.
CREATE INDEX flying_sites_point_geom ON flying_sites USING gist ((point::geometry));
