-- The safety check-in: a contact who said no reads as not answered yet
-- (TASK-597 part A5, ADR-0463, docs/DATABASE.md); and what of a warning
-- was done for each contact. Only additions.

-- `removed_at`: the owner took a person who had declined out of the list.
-- The row stays, unseen, so adding them again asks nobody; any other contact
-- removed is deleted. Only who declined can be there, by the CHECK: the
-- code before this part hides who declined, so going back to it never shows
-- a removed person as a contact again.
SET LOCAL lock_timeout = '5s';

ALTER TABLE safety_contacts
    ADD COLUMN removed_at timestamptz
    CHECK (removed_at IS NULL OR declined_at IS NOT NULL);

-- `bell_at`: the warning began for this person: its line is in their bell,
-- written once however many times the push is tried. Who has it hears
-- «… is OK» too. `ok_told_at`: «… is OK» left for this contact, a push or
-- the letter: the round tries again only for the others.
ALTER TABLE safety_checkin_contacts
    ADD COLUMN bell_at timestamptz,
    ADD COLUMN ok_told_at timestamptz;
