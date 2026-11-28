package com.align.domain.task.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record TaskCompletionRequest(
    @NotNull(message = "완료 여부를 선택하세요.") Boolean completed,
    @NotNull(message = "할 일 버전이 필요합니다.")
    @PositiveOrZero(message = "할 일 버전은 0 이상이어야 합니다.")
    Long version
) {
}
