package com.align.domain.schedule.dto;

import org.hibernate.validator.constraints.CodePointLength;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;

import jakarta.validation.constraints.NotBlank;

public record ScheduleCreateRequest(
    @NotBlank(message = "일정 제목을 입력하세요.")
    @CodePointLength(max = 200, message = "일정 제목은 200자 이하여야 합니다.")
    String title,

    String planDate,

    @NotBlank(message = "시작 시각을 입력하세요.")
    String startsAt,

    String endsAt,
    boolean autoStart,
    JsonNode tagIds
) {
    public ScheduleCreateRequest {
        if (title != null) {
            title = title.strip();
        }
    }

    @JsonCreator
    static ScheduleCreateRequest fromJson(
        @JsonProperty("title") JsonNode title,
        @JsonProperty("planDate") String planDate,
        @JsonProperty("startsAt") String startsAt,
        @JsonProperty("endsAt") String endsAt,
        @JsonProperty("autoStart") JsonNode autoStart,
        @JsonProperty("tagIds") JsonNode tagIds
    ) {
        if (autoStart != null && !autoStart.isBoolean()) {
            throw new IllegalArgumentException("autoStart must be a boolean.");
        }
        return new ScheduleCreateRequest(
            title == null ? null : title.textValue(), planDate, startsAt, endsAt,
            autoStart != null && autoStart.booleanValue(), tagIds
        );
    }
}
