ALTER TABLE tag
    ADD COLUMN color VARCHAR(16) COLLATE utf8mb4_0900_bin NOT NULL DEFAULT 'teal',
    ADD CONSTRAINT chk_tag_color CHECK (color IN ('blue', 'teal', 'green', 'orange', 'pink', 'purple'));
