package com.align.domain.task.dto;

import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

import com.align.domain.tag.dto.TagResponse;
import com.align.domain.task.entity.Task;

public record LinkedTaskResponse(String id, String title, Instant completedAt, List<TagResponse> tags, long version) {
    public static LinkedTaskResponse from(Task task, List<TagResponse> tags) {
        var completedAt = task.getCompletedAtUtc();
        return new LinkedTaskResponse(task.getId().toString(), task.getTitle(),
            completedAt == null ? null : completedAt.toInstant(ZoneOffset.UTC), tags, task.getVersion());
    }
}
