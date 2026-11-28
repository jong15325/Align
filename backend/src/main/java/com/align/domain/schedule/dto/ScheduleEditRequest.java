package com.align.domain.schedule.dto;

import org.hibernate.validator.constraints.CodePointLength;

import com.fasterxml.jackson.databind.JsonNode;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record ScheduleEditRequest(
    @NotBlank(message = "일정 제목을 입력하세요.")
    @CodePointLength(max = 200, message = "일정 제목은 200자 이하여야 합니다.")
    String title,

    @NotBlank(message = "계획 날짜를 입력하세요.")
    String planDate,

    @NotBlank(message = "시작 시각을 입력하세요.")
    String startsAt,

    String endsAt,

    @NotNull(message = "자동 시작을 사용할지 선택하세요.")
    Boolean autoStart,

    @NotNull(message = "일정 버전이 필요합니다.")
    @PositiveOrZero(message = "일정 버전은 0 이상이어야 합니다.")
    Long version,

    boolean reselectAutoStart,
    JsonNode tagIds
) {
    public ScheduleEditRequest {
        if (title != null) {
            title = title.strip();
        }
    }
}
