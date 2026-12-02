-- «Photos of my activities» (TASK-525 part A, ADR-0422, docs/DATABASE.md).
-- A migration already in main is never edited: write the next one.

-- While true, a member who sees one of the account's drawings with a line
-- («Everyone» or «Followers») can make a photo of their own with that line,
-- the owner's username, the distance and the time, and share it outside the
-- app (track_photos.py, drawings.TRACK_PHOTO_SQL). The photo is made on the
-- phone and never reaches the server. On from the start, for the accounts of
-- before too: the user's choice of 2026-11-29, told in the privacy text.
-- Off, no one else is offered the photo; its owner always is.
ALTER TABLE users ADD COLUMN track_photos boolean NOT NULL DEFAULT true;
