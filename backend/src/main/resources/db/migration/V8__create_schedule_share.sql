CREATE TABLE schedule_share (
    id BIGINT NOT NULL AUTO_INCREMENT,
    member_id BIGINT NOT NULL,
    plan_date DATE NOT NULL,
    token_hash VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    created_at_utc DATETIME(6) NOT NULL,
    expires_at_utc DATETIME(6) NOT NULL,
    revoked_at_utc DATETIME(6),
    show_titles BOOLEAN NOT NULL,
    snapshot_items JSON NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_schedule_share_member_date (member_id, plan_date),
    UNIQUE KEY uk_schedule_share_token_hash (token_hash),
    CONSTRAINT fk_schedule_share_member FOREIGN KEY (member_id) REFERENCES member (id),
    CONSTRAINT chk_schedule_share_expiry CHECK (expires_at_utc > created_at_utc)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
