package com.align.domain.task.dto;

import java.util.List;

import com.align.domain.task.entity.TaskPlacementMode;
import com.fasterxml.jackson.databind.JsonNode;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record TaskPlacementRequest(
    @NotNull(message = "할 일 배치를 선택하세요.") TaskPlacementMode placementMode,
    String planDate,
    String startsAt,
    String endsAt,
    @NotNull(message = "할 일 버전이 필요합니다.")
    @PositiveOrZero(message = "할 일 버전은 0 이상이어야 합니다.")
    Long version,
    JsonNode title,
    List<@NotNull(message = "연결할 일정을 선택하세요.") @Valid TaskParentRequest> links,
    @Valid TaskParentRequest fallbackLink,
    JsonNode tagIds
) {
}
