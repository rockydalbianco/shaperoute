-- The thumbnails of the photos of the drawings (TASK-503, docs/DATABASE.md).
-- A migration already in main is never edited: write the next one.

-- The photo with its shorter side 360 px, for a cell of a grid. Empty for
-- the photos kept before: drawing_photos.py makes each one the first time it
-- is asked for, and keeps it. No column default: nothing is rewritten.
ALTER TABLE drawing_photos ADD COLUMN thumb bytea;
