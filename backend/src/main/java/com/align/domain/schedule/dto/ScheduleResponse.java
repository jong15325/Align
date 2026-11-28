package com.align.domain.schedule.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.entity.ScheduleStatus;
import com.align.domain.tag.dto.TagResponse;
import com.align.domain.task.dto.LinkedTaskResponse;

public record ScheduleResponse(
    String id,
    String title,
    LocalDateTime startsAt,
    LocalDateTime endsAt,
    ScheduleStatus status,
    boolean autoStart,
    Instant completedAt,
    long version,
    String kind,
    LocalDate planDate,
    Instant startedAt,
    LocalDate originalPlanDate,
    String routineId,
    List<TagResponse> tags,
    List<LinkedTaskResponse> linkedTasks
) {
    public static ScheduleResponse from(ScheduleEvent event) {
        return from(event, List.of(), List.of());
    }

    public static ScheduleResponse from(ScheduleEvent event, List<TagResponse> tags, List<LinkedTaskResponse> linkedTasks) {
        return new ScheduleResponse(
            event.getId().toString(),
            event.getTitle(),
            event.getStartsAt(),
            event.getEndsAt(),
            event.getStatus(),
            event.isAutoStart(),
            utcInstant(event.getCompletedAtUtc()),
            event.getVersion(),
            event.getRoutineId() == null ? "SCHEDULE" : "ROUTINE_OCCURRENCE",
            event.getPlanDate(),
            utcInstant(event.getStartedAtUtc()),
            event.getOriginalPlanDate(),
            event.getRoutineId() == null ? null : event.getRoutineId().toString(),
            tags,
            linkedTasks
        );
    }

    private static Instant utcInstant(LocalDateTime value) {
        return value == null ? null : value.toInstant(ZoneOffset.UTC);
    }
}
