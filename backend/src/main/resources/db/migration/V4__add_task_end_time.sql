ALTER TABLE task
    ADD COLUMN ends_at DATETIME(6) NULL,
    ADD CONSTRAINT chk_task_end_time CHECK (
        ends_at IS NULL OR (
            CAST(placement_mode AS BINARY) = 'TIMED'
            AND DATEDIFF(ends_at, plan_date) BETWEEN 0 AND 1
            AND ends_at > starts_at
            AND SECOND(ends_at) = 0 AND MICROSECOND(ends_at) = 0
        )
    );
