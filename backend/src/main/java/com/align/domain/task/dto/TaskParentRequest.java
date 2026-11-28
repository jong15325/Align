package com.align.domain.task.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;

public record TaskParentRequest(
    @NotNull(message = "연결할 일정 ID가 필요합니다.")
    @Pattern(regexp = "[1-9][0-9]*", message = "연결할 일정 ID는 양의 정수여야 합니다.") String id,
    @NotNull(message = "연결할 일정의 버전이 필요합니다.")
    @PositiveOrZero(message = "일정 버전은 0 이상이어야 합니다.") Long version
) {
}
