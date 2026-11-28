CREATE TABLE schedule_event (
    id BIGINT NOT NULL AUTO_INCREMENT,
    title VARCHAR(200) NOT NULL,
    starts_at DATETIME(6) NOT NULL,
    ends_at DATETIME(6),
    status VARCHAR(16) NOT NULL DEFAULT 'SCHEDULED',
    auto_start BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at DATETIME(6),
    version BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    INDEX ix_schedule_event_start (starts_at, id),
    INDEX ix_schedule_event_auto_start (status, auto_start, starts_at),
    CONSTRAINT chk_schedule_event_title CHECK (
        CHAR_LENGTH(title) > 0 AND CHAR_LENGTH(title) = CHAR_LENGTH(TRIM(title))
    ),
    CONSTRAINT chk_schedule_event_status CHECK (
        CAST(status AS BINARY) IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED')
    ),
    CONSTRAINT chk_schedule_event_start_precision CHECK (
        SECOND(starts_at) = 0 AND MICROSECOND(starts_at) = 0
    ),
    CONSTRAINT chk_schedule_event_end CHECK (
        ends_at IS NULL OR (
            DATE(ends_at) = DATE(starts_at) AND ends_at > starts_at
            AND SECOND(ends_at) = 0 AND MICROSECOND(ends_at) = 0
        )
    )
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
