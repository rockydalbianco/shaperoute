-- The ski resorts found without accents and word by word, and the icon each
-- resort's own website declares (TASK-549 part C, ADR-0433,
-- docs/DATABASE.md). A migration already in main is never edited: write the
-- next one.

-- The name as the search reads it: without accents, in lower case, the
-- punctuation as spaces («Sölden» → «solden», «Val d'Isère» → «val d isere»).
-- Written by the import (resort_import.py, ski_resorts.fold); '' until the
-- next import, and the search then reads `name` as before.
ALTER TABLE ski_resorts
    ADD COLUMN name_folded text NOT NULL DEFAULT ''
        CHECK (length(name_folded) <= 240);

-- The icon of the resort's website (apple-touch-icon, else the site's icon),
-- fetched only by hand with `python -m shaperoute_api.resort_icons`, never by
-- the API. A PNG, JPEG or ICO, at most 64 KB; NULL: none found, or not tried.
-- `icon_at`: when the command last tried, found or not. `icon_off`: taken
-- away for this resort (the resort asked), kept across the imports and the
-- command. Shown only while SHAPEROUTE_RESORT_ICONS is on.
ALTER TABLE ski_resorts
    ADD COLUMN icon bytea CHECK (octet_length(icon) BETWEEN 1 AND 65536),
    ADD COLUMN icon_type text
        CHECK (icon_type IN ('image/png', 'image/jpeg', 'image/x-icon')),
    ADD COLUMN icon_at timestamptz,
    ADD COLUMN icon_off boolean NOT NULL DEFAULT false,
    ADD CONSTRAINT ski_resorts_icon_with_type
        CHECK ((icon IS NULL) = (icon_type IS NULL));
