package com.align.domain.task.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

import com.align.domain.tag.dto.TagResponse;
import com.align.domain.task.entity.Task;
import com.align.domain.task.entity.TaskPlacementMode;
import com.fasterxml.jackson.annotation.JsonFormat;

public record TaskResponse(
    String kind,
    String id,
    String title,
    TaskPlacementMode placementMode,
    LocalDate planDate,
    @JsonFormat(pattern = "uuuu-MM-dd'T'HH:mm") LocalDateTime startsAt,
    @JsonFormat(pattern = "uuuu-MM-dd'T'HH:mm") LocalDateTime endsAt,
    Instant completedAt,
    LocalDate displayPlanDate,
    List<TaskParentResponse> links,
    List<TagResponse> tags,
    long version
) {
    public static TaskResponse from(Task task) {
        return from(task, task.getPlanDate(), List.of(), List.of());
    }

    public static TaskResponse from(Task task, LocalDate displayPlanDate, List<TaskParentResponse> links,
                                    List<TagResponse> tags) {
        LocalDateTime completedAtUtc = task.getCompletedAtUtc();
        return new TaskResponse(
            "TASK",
            task.getId().toString(),
            task.getTitle(),
            task.getPlacementMode(),
            task.getPlanDate(),
            task.getStartsAt(),
            task.getEndsAt(),
            completedAtUtc == null ? null : completedAtUtc.toInstant(ZoneOffset.UTC),
            displayPlanDate,
            links,
            tags,
            task.getVersion()
        );
    }
}
