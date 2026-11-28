package com.align.domain.schedule.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

import com.align.domain.schedule.entity.ScheduleStatus;

public record ScheduleWeekItem(
    Long id,
    Long routineId,
    String title,
    LocalDate planDate,
    LocalDateTime startsAt,
    LocalDateTime endsAt,
    LocalDateTime completedAtUtc,
    ScheduleStatus status
) {
}
