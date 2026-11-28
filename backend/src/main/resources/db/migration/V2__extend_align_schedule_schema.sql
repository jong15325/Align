CREATE TABLE routine (
    id BIGINT NOT NULL AUTO_INCREMENT,
    starts_on DATE NOT NULL,
    ends_before DATE,
    version BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    CONSTRAINT chk_routine_dates CHECK (ends_before IS NULL OR ends_before >= starts_on)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE routine_rule (
    id BIGINT NOT NULL AUTO_INCREMENT,
    routine_id BIGINT NOT NULL,
    effective_from DATE NOT NULL,
    superseded_at DATETIME(6),
    title VARCHAR(200) NOT NULL,
    weekdays_mask TINYINT UNSIGNED NOT NULL,
    start_time TIME(0),
    start_day_offset TINYINT NOT NULL DEFAULT 0,
    end_time TIME(0),
    end_day_offset TINYINT NOT NULL DEFAULT 0,
    auto_start BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (id),
    INDEX ix_routine_rule_effective (routine_id, effective_from, id),
    CONSTRAINT fk_routine_rule_routine FOREIGN KEY (routine_id) REFERENCES routine (id),
    CONSTRAINT chk_routine_rule_title CHECK (
        CHAR_LENGTH(title) > 0 AND CHAR_LENGTH(title) = CHAR_LENGTH(TRIM(title))
    ),
    CONSTRAINT chk_routine_rule_weekdays CHECK (weekdays_mask BETWEEN 1 AND 127),
    CONSTRAINT chk_routine_rule_day_offsets CHECK (
        start_day_offset IN (0, 1) AND end_day_offset IN (0, 1)
    ),
    CONSTRAINT chk_routine_rule_times CHECK (
        (start_time IS NULL AND end_time IS NULL AND auto_start = FALSE)
        OR (
            start_time IS NOT NULL
            AND TIME_TO_SEC(start_time) BETWEEN 0 AND 86399
            AND SECOND(start_time) = 0
            AND (
                end_time IS NULL OR (
                    TIME_TO_SEC(end_time) BETWEEN 0 AND 86399
                    AND SECOND(end_time) = 0
                    AND (
                        end_day_offset > start_day_offset
                        OR (end_day_offset = start_day_offset AND end_time > start_time)
                    )
                )
            )
        )
    )
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE routine_pause (
    id BIGINT NOT NULL AUTO_INCREMENT,
    routine_id BIGINT NOT NULL,
    paused_from DATE NOT NULL,
    resumed_on DATE,
    PRIMARY KEY (id),
    INDEX ix_routine_pause_dates (routine_id, paused_from, resumed_on),
    CONSTRAINT fk_routine_pause_routine FOREIGN KEY (routine_id) REFERENCES routine (id),
    CONSTRAINT chk_routine_pause_dates CHECK (resumed_on IS NULL OR resumed_on >= paused_from)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

ALTER TABLE schedule_event ADD COLUMN plan_date DATE;

UPDATE schedule_event SET plan_date = DATE(starts_at);

ALTER TABLE schedule_event
    MODIFY COLUMN plan_date DATE NOT NULL,
    MODIFY COLUMN starts_at DATETIME(6) NULL,
    ADD COLUMN routine_id BIGINT,
    ADD COLUMN original_plan_date DATE,
    ADD COLUMN routine_rule_id BIGINT,
    ADD COLUMN is_exception BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN tags_overridden BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN is_suppressed BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN auto_start_held BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN started_at_utc DATETIME(6),
    ADD COLUMN deleted_at DATETIME(6),
    DROP CHECK chk_schedule_event_end,
    ADD UNIQUE KEY uk_schedule_event_occurrence (routine_id, original_plan_date),
    ADD INDEX ix_schedule_event_plan (plan_date, starts_at, id),
    ADD INDEX ix_schedule_event_in_progress (status, started_at_utc, starts_at, id),
    ADD CONSTRAINT fk_schedule_event_routine FOREIGN KEY (routine_id) REFERENCES routine (id),
    ADD CONSTRAINT fk_schedule_event_rule FOREIGN KEY (routine_rule_id) REFERENCES routine_rule (id),
    ADD CONSTRAINT chk_schedule_event_routine_fields CHECK (
        (routine_id IS NULL AND original_plan_date IS NULL AND routine_rule_id IS NULL)
        OR (routine_id IS NOT NULL AND original_plan_date IS NOT NULL AND routine_rule_id IS NOT NULL)
    ),
    ADD CONSTRAINT chk_schedule_event_plan_times CHECK (
        (starts_at IS NULL AND routine_id IS NOT NULL AND ends_at IS NULL AND auto_start = FALSE)
        OR (
            starts_at IS NOT NULL AND DATEDIFF(starts_at, plan_date) BETWEEN 0 AND 1
            AND (
                ends_at IS NULL OR (
                    DATEDIFF(ends_at, plan_date) BETWEEN 0 AND 1 AND ends_at > starts_at
                    AND SECOND(ends_at) = 0 AND MICROSECOND(ends_at) = 0
                )
            )
        )
    );

CREATE TABLE task (
    id BIGINT NOT NULL AUTO_INCREMENT,
    title VARCHAR(200) NOT NULL,
    placement_mode VARCHAR(12) NOT NULL DEFAULT 'UNDATED',
    plan_date DATE,
    starts_at DATETIME(6),
    completed_at DATETIME(6),
    deleted_at DATETIME(6),
    version BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    INDEX ix_task_plan (plan_date, starts_at, id),
    INDEX ix_task_completed (completed_at, id),
    CONSTRAINT chk_task_title CHECK (
        CHAR_LENGTH(title) > 0 AND CHAR_LENGTH(title) = CHAR_LENGTH(TRIM(title))
    ),
    CONSTRAINT chk_task_placement CHECK (
        (
            CAST(placement_mode AS BINARY) IN ('UNDATED', 'LINKED')
            AND plan_date IS NULL AND starts_at IS NULL
        )
        OR (
            CAST(placement_mode AS BINARY) = 'DATE_ONLY'
            AND plan_date IS NOT NULL AND starts_at IS NULL
        )
        OR (
            CAST(placement_mode AS BINARY) = 'TIMED'
            AND plan_date IS NOT NULL AND starts_at IS NOT NULL
            AND DATEDIFF(starts_at, plan_date) BETWEEN 0 AND 1
            AND SECOND(starts_at) = 0 AND MICROSECOND(starts_at) = 0
        )
    )
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE task_schedule_link (
    task_id BIGINT NOT NULL,
    schedule_event_id BIGINT NOT NULL,
    PRIMARY KEY (task_id, schedule_event_id),
    INDEX ix_task_schedule_link_event (schedule_event_id, task_id),
    CONSTRAINT fk_task_schedule_link_task FOREIGN KEY (task_id) REFERENCES task (id),
    CONSTRAINT fk_task_schedule_link_event FOREIGN KEY (schedule_event_id) REFERENCES schedule_event (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE tag (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(40) NOT NULL,
    name_key VARCHAR(128) COLLATE utf8mb4_0900_bin NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    UNIQUE KEY uk_tag_name_key (name_key),
    CONSTRAINT chk_tag_name CHECK (
        CHAR_LENGTH(name) > 0 AND CHAR_LENGTH(name) = CHAR_LENGTH(TRIM(name))
    ),
    CONSTRAINT chk_tag_name_key CHECK (CHAR_LENGTH(name_key) > 0)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE schedule_event_tag (
    schedule_event_id BIGINT NOT NULL,
    tag_id BIGINT NOT NULL,
    PRIMARY KEY (schedule_event_id, tag_id),
    INDEX ix_schedule_event_tag_tag (tag_id, schedule_event_id),
    CONSTRAINT fk_schedule_event_tag_event FOREIGN KEY (schedule_event_id) REFERENCES schedule_event (id),
    CONSTRAINT fk_schedule_event_tag_tag FOREIGN KEY (tag_id) REFERENCES tag (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE task_tag (
    task_id BIGINT NOT NULL,
    tag_id BIGINT NOT NULL,
    PRIMARY KEY (task_id, tag_id),
    INDEX ix_task_tag_tag (tag_id, task_id),
    CONSTRAINT fk_task_tag_task FOREIGN KEY (task_id) REFERENCES task (id),
    CONSTRAINT fk_task_tag_tag FOREIGN KEY (tag_id) REFERENCES tag (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE routine_rule_tag (
    routine_rule_id BIGINT NOT NULL,
    tag_id BIGINT NOT NULL,
    PRIMARY KEY (routine_rule_id, tag_id),
    INDEX ix_routine_rule_tag_tag (tag_id, routine_rule_id),
    CONSTRAINT fk_routine_rule_tag_rule FOREIGN KEY (routine_rule_id) REFERENCES routine_rule (id),
    CONSTRAINT fk_routine_rule_tag_tag FOREIGN KEY (tag_id) REFERENCES tag (id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
