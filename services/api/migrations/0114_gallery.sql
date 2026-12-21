-- The public gallery of GPS art (TASK-596 part A, ADR-0462, docs/DATABASE.md).
-- A migration already in main is never edited: write the next one.

-- When the account turned on «Public gallery», confirming it is 18 or
-- older; null: off. Off for every account from the start, the accounts of
-- before included (the user's choice of 2026-12-08): the gallery shows only
-- the drawings of whoever asked. Turned off, it goes back to null.
ALTER TABLE users ADD COLUMN gallery_since timestamptz;

-- The owner took this drawing out of the gallery («Remove from gallery»),
-- whatever the account's switch says.
ALTER TABLE drawings ADD COLUMN gallery_out boolean NOT NULL DEFAULT false;

-- A word, a photo or a hand drawing enters the gallery only after the
-- person who runs MuW has looked at it (the user's choice of 2026-12-08):
-- null, nobody asked yet; 'waiting', asked; 'shown' or 'kept_out', the
-- answer. A shape of the catalogue needs none.
ALTER TABLE drawings ADD COLUMN gallery_review text
    CONSTRAINT drawings_gallery_review_check
    CHECK (gallery_review IN ('waiting', 'shown', 'kept_out'));
