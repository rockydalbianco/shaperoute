-- The safety check-in: a contact who said no reads as not answered yet
-- (TASK-597 part A5, ADR-0463, docs/DATABASE.md). Only an addition.

-- `removed_at`: the owner took a person who had declined out of the list.
-- The row stays, unseen, so adding them again asks nobody; any other contact
-- removed is deleted. Only who declined can be there, by the CHECK: the
-- code before this part hides who declined, so going back to it never shows
-- a removed person as a contact again.
SET LOCAL lock_timeout = '5s';

ALTER TABLE safety_contacts
    ADD COLUMN removed_at timestamptz
    CHECK (removed_at IS NULL OR declined_at IS NOT NULL);
