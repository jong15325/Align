package com.align.domain.calendar.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import com.align.domain.schedule.entity.ScheduleStatus;

public record CalendarWeekResponse(LocalDate startDate, LocalDate endDate, LocalDate today, List<Day> days) {
    public record Day(LocalDate planDate, int timelineCount, int untimedCount, List<Item> items, int additionalCount) {
    }

    public record Item(
        String kind,
        String id,
        String title,
        LocalDate planDate,
        LocalDateTime startsAt,
        LocalDateTime endsAt,
        Instant completedAt,
        ScheduleStatus status
    ) {
    }
}
