package com.align.domain.schedule.dto;

import com.align.domain.schedule.entity.ScheduleStatus;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record ScheduleStatusRequest(
    @NotNull(message = "변경할 일정 상태를 선택하세요.")
    ScheduleStatus status,

    @NotNull(message = "일정 버전이 필요합니다.")
    @PositiveOrZero(message = "일정 버전은 0 이상이어야 합니다.")
    Long version
) {
}
