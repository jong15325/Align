package com.align.domain.schedule.entity;

public enum ScheduleStatus {
    SCHEDULED,
    IN_PROGRESS,
    COMPLETED,
    SKIPPED;

    public boolean canChangeTo(ScheduleStatus next) {
        return this == next || switch (this) {
            case SCHEDULED -> next == IN_PROGRESS || next == COMPLETED || next == SKIPPED;
            case IN_PROGRESS -> next == SCHEDULED || next == COMPLETED || next == SKIPPED;
            case COMPLETED, SKIPPED -> next == SCHEDULED;
        };
    }
}
