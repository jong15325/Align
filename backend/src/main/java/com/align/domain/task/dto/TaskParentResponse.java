package com.align.domain.task.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.entity.ScheduleStatus;
import com.fasterxml.jackson.annotation.JsonFormat;

public record TaskParentResponse(
    String id,
    String kind,
    String title,
    LocalDate planDate,
    @JsonFormat(pattern = "uuuu-MM-dd'T'HH:mm") LocalDateTime startsAt,
    ScheduleStatus status,
    long version
) {
    public static TaskParentResponse from(ScheduleEvent event) {
        return new TaskParentResponse(event.getId().toString(), event.getRoutineId() == null ? "SCHEDULE" : "ROUTINE_OCCURRENCE",
            event.getTitle(), event.getPlanDate(), event.getStartsAt(), event.getStatus(), event.getVersion());
    }
}
