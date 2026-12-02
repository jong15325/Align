package com.align.domain.task.entity;

import java.io.Serializable;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

@Entity
@Table(name = "task_schedule_link")
@IdClass(TaskScheduleLink.Key.class)
public class TaskScheduleLink {

    @Column(name = "member_id", nullable = false, updatable = false)
    private long memberId;

    @Id
    @Column(name = "task_id", nullable = false)
    private Long taskId;

    @Id
    @Column(name = "schedule_event_id", nullable = false)
    private Long scheduleEventId;

    protected TaskScheduleLink() {
    }

    public TaskScheduleLink(long memberId, long taskId, long scheduleEventId) {
        this.memberId = memberId;
        this.taskId = taskId;
        this.scheduleEventId = scheduleEventId;
    }

    public static class Key implements Serializable {
        private Long taskId;
        private Long scheduleEventId;

        public Key() {
        }

        @Override
        public boolean equals(Object value) {
            return value instanceof Key key && Objects.equals(taskId, key.taskId)
                && Objects.equals(scheduleEventId, key.scheduleEventId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(taskId, scheduleEventId);
        }
    }
}
