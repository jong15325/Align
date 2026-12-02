CREATE TABLE member (
    id BIGINT NOT NULL AUTO_INCREMENT,
    login_id VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    name VARCHAR(80) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_member_login_id (login_id),
    CONSTRAINT chk_member_status CHECK (CAST(status AS BINARY) IN ('ACTIVE', 'DISABLED'))
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

ALTER TABLE routine ADD COLUMN member_id BIGINT NULL;
ALTER TABLE routine_rule ADD COLUMN member_id BIGINT NULL;
ALTER TABLE routine_pause ADD COLUMN member_id BIGINT NULL;
ALTER TABLE schedule_event ADD COLUMN member_id BIGINT NULL;
ALTER TABLE task ADD COLUMN member_id BIGINT NULL;
ALTER TABLE tag ADD COLUMN member_id BIGINT NULL;
ALTER TABLE task_schedule_link ADD COLUMN member_id BIGINT NULL;
ALTER TABLE schedule_event_tag ADD COLUMN member_id BIGINT NULL;
ALTER TABLE task_tag ADD COLUMN member_id BIGINT NULL;
ALTER TABLE routine_rule_tag ADD COLUMN member_id BIGINT NULL;
