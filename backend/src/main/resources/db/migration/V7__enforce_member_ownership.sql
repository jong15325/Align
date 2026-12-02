ALTER TABLE routine
    MODIFY COLUMN member_id BIGINT NOT NULL,
    ADD UNIQUE KEY uk_routine_member_id (member_id, id),
    ADD INDEX ix_routine_member_dates (member_id, deleted_at, starts_on, ends_before),
    ADD CONSTRAINT fk_routine_member FOREIGN KEY (member_id) REFERENCES member (id);

ALTER TABLE routine_rule
    DROP FOREIGN KEY fk_routine_rule_routine,
    DROP INDEX ix_routine_rule_effective,
    MODIFY COLUMN member_id BIGINT NOT NULL,
    ADD UNIQUE KEY uk_routine_rule_member_id (member_id, id),
    ADD UNIQUE KEY uk_routine_rule_member_routine_id (member_id, routine_id, id),
    ADD INDEX ix_routine_rule_member_effective (member_id, routine_id, effective_from, id),
    ADD CONSTRAINT fk_routine_rule_member FOREIGN KEY (member_id) REFERENCES member (id),
    ADD CONSTRAINT fk_routine_rule_owner FOREIGN KEY (member_id, routine_id) REFERENCES routine (member_id, id);

ALTER TABLE routine_pause
    DROP FOREIGN KEY fk_routine_pause_routine,
    DROP INDEX ix_routine_pause_dates,
    MODIFY COLUMN member_id BIGINT NOT NULL,
    ADD INDEX ix_routine_pause_member_dates (member_id, routine_id, paused_from, resumed_on),
    ADD CONSTRAINT fk_routine_pause_member FOREIGN KEY (member_id) REFERENCES member (id),
    ADD CONSTRAINT fk_routine_pause_owner FOREIGN KEY (member_id, routine_id) REFERENCES routine (member_id, id);

ALTER TABLE schedule_event
    DROP FOREIGN KEY fk_schedule_event_routine,
    DROP FOREIGN KEY fk_schedule_event_rule,
    DROP INDEX uk_schedule_event_occurrence,
    DROP INDEX ix_schedule_event_plan,
    DROP INDEX ix_schedule_event_in_progress,
    MODIFY COLUMN member_id BIGINT NOT NULL,
    ADD UNIQUE KEY uk_schedule_event_member_id (member_id, id),
    ADD UNIQUE KEY uk_schedule_event_member_occurrence (member_id, routine_id, original_plan_date),
    ADD INDEX ix_schedule_event_member_plan (member_id, plan_date, starts_at, id),
    ADD INDEX ix_schedule_event_member_progress (member_id, status, started_at_utc, starts_at, id),
    ADD INDEX ix_schedule_event_member_auto_start (member_id, status, auto_start, starts_at),
    ADD CONSTRAINT fk_schedule_event_member FOREIGN KEY (member_id) REFERENCES member (id),
    ADD CONSTRAINT fk_schedule_event_routine_owner FOREIGN KEY (member_id, routine_id) REFERENCES routine (member_id, id),
    ADD CONSTRAINT fk_schedule_event_rule_owner FOREIGN KEY (member_id, routine_id, routine_rule_id)
        REFERENCES routine_rule (member_id, routine_id, id);

ALTER TABLE task
    DROP INDEX ix_task_plan,
    DROP INDEX ix_task_completed,
    MODIFY COLUMN member_id BIGINT NOT NULL,
    ADD UNIQUE KEY uk_task_member_id (member_id, id),
    ADD INDEX ix_task_member_plan (member_id, plan_date, starts_at, id),
    ADD INDEX ix_task_member_completed (member_id, completed_at, id),
    ADD CONSTRAINT fk_task_member FOREIGN KEY (member_id) REFERENCES member (id);

ALTER TABLE tag
    DROP INDEX uk_tag_name_key,
    MODIFY COLUMN member_id BIGINT NOT NULL,
    ADD UNIQUE KEY uk_tag_member_id (member_id, id),
    ADD UNIQUE KEY uk_tag_member_name_key (member_id, name_key),
    ADD CONSTRAINT fk_tag_member FOREIGN KEY (member_id) REFERENCES member (id);

ALTER TABLE task_schedule_link
    DROP FOREIGN KEY fk_task_schedule_link_task,
    DROP FOREIGN KEY fk_task_schedule_link_event,
    DROP INDEX ix_task_schedule_link_event,
    MODIFY COLUMN member_id BIGINT NOT NULL,
    ADD INDEX ix_task_schedule_link_member_task (member_id, task_id, schedule_event_id),
    ADD INDEX ix_task_schedule_link_member_event (member_id, schedule_event_id, task_id),
    ADD CONSTRAINT fk_task_schedule_link_member FOREIGN KEY (member_id) REFERENCES member (id),
    ADD CONSTRAINT fk_task_schedule_link_task_owner FOREIGN KEY (member_id, task_id) REFERENCES task (member_id, id),
    ADD CONSTRAINT fk_task_schedule_link_event_owner FOREIGN KEY (member_id, schedule_event_id) REFERENCES schedule_event (member_id, id);

ALTER TABLE schedule_event_tag
    DROP FOREIGN KEY fk_schedule_event_tag_event,
    DROP FOREIGN KEY fk_schedule_event_tag_tag,
    DROP INDEX ix_schedule_event_tag_tag,
    MODIFY COLUMN member_id BIGINT NOT NULL,
    ADD INDEX ix_schedule_event_tag_member_event (member_id, schedule_event_id, tag_id),
    ADD INDEX ix_schedule_event_tag_member_tag (member_id, tag_id, schedule_event_id),
    ADD CONSTRAINT fk_schedule_event_tag_member FOREIGN KEY (member_id) REFERENCES member (id),
    ADD CONSTRAINT fk_schedule_event_tag_event_owner FOREIGN KEY (member_id, schedule_event_id) REFERENCES schedule_event (member_id, id),
    ADD CONSTRAINT fk_schedule_event_tag_tag_owner FOREIGN KEY (member_id, tag_id) REFERENCES tag (member_id, id) ON DELETE CASCADE;

ALTER TABLE task_tag
    DROP FOREIGN KEY fk_task_tag_task,
    DROP FOREIGN KEY fk_task_tag_tag,
    DROP INDEX ix_task_tag_tag,
    MODIFY COLUMN member_id BIGINT NOT NULL,
    ADD INDEX ix_task_tag_member_task (member_id, task_id, tag_id),
    ADD INDEX ix_task_tag_member_tag (member_id, tag_id, task_id),
    ADD CONSTRAINT fk_task_tag_member FOREIGN KEY (member_id) REFERENCES member (id),
    ADD CONSTRAINT fk_task_tag_task_owner FOREIGN KEY (member_id, task_id) REFERENCES task (member_id, id),
    ADD CONSTRAINT fk_task_tag_tag_owner FOREIGN KEY (member_id, tag_id) REFERENCES tag (member_id, id) ON DELETE CASCADE;

ALTER TABLE routine_rule_tag
    DROP FOREIGN KEY fk_routine_rule_tag_rule,
    DROP FOREIGN KEY fk_routine_rule_tag_tag,
    DROP INDEX ix_routine_rule_tag_tag,
    MODIFY COLUMN member_id BIGINT NOT NULL,
    ADD INDEX ix_routine_rule_tag_member_rule (member_id, routine_rule_id, tag_id),
    ADD INDEX ix_routine_rule_tag_member_tag (member_id, tag_id, routine_rule_id),
    ADD CONSTRAINT fk_routine_rule_tag_member FOREIGN KEY (member_id) REFERENCES member (id),
    ADD CONSTRAINT fk_routine_rule_tag_rule_owner FOREIGN KEY (member_id, routine_rule_id) REFERENCES routine_rule (member_id, id),
    ADD CONSTRAINT fk_routine_rule_tag_tag_owner FOREIGN KEY (member_id, tag_id) REFERENCES tag (member_id, id) ON DELETE CASCADE;
