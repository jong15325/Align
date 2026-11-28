package com.align.domain.routine.dto;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.util.List;

import org.hibernate.validator.constraints.CodePointLength;

import com.align.domain.routine.entity.RoutineRule.TimeOnPlanDate;
import com.align.domain.routine.entity.RoutineRule.Weekday;
import com.align.domain.routine.service.RoutineService.RoutineValidationException;
import com.align.domain.routine.service.RoutineService.RuleInput;
import com.align.domain.tag.controller.TagRequestValues;
import com.fasterxml.jackson.databind.JsonNode;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public final class RoutineRequests {

    private static final DateTimeFormatter RULE_TIME = DateTimeFormatter.ofPattern("HH:mm")
        .withResolverStyle(ResolverStyle.STRICT);

    private RoutineRequests() {
    }

    public record CreateRequest(
        @NotBlank(message = "루틴 시작 날짜를 입력하세요.") String startsOn,
        @NotBlank(message = "루틴 제목을 입력하세요.") String title,
        @NotEmpty(message = "반복할 요일을 선택하세요.") List<@NotNull String> weekdays,
        @Valid ClockTime start,
        @Valid ClockTime end,
        @NotNull(message = "자동 시작을 사용할지 선택하세요.") Boolean autoStart,
        JsonNode tagIds
    ) {
        public RuleInput ruleInput() {
            return toRuleInput(title, weekdays, start, end, autoStart, tagIds);
        }
    }

    public record RuleEditRequest(
        @NotBlank(message = "적용 날짜를 입력하세요.") String effectiveFrom,
        @NotNull(message = "루틴 버전이 필요합니다.") @PositiveOrZero Long version,
        @NotBlank(message = "루틴 제목을 입력하세요.") String title,
        @NotEmpty(message = "반복할 요일을 선택하세요.") List<@NotNull String> weekdays,
        @Valid ClockTime start,
        @Valid ClockTime end,
        @NotNull(message = "자동 시작을 사용할지 선택하세요.") Boolean autoStart,
        JsonNode tagIds
    ) {
        public RuleInput ruleInput() {
            return toRuleInput(title, weekdays, start, end, autoStart, tagIds);
        }
    }

    public record ActionRequest(
        @NotBlank(message = "적용 날짜를 입력하세요.") String effectiveDate,
        @NotNull(message = "루틴 버전이 필요합니다.") @PositiveOrZero Long version
    ) {
    }

    public record OccurrenceEditRequest(
        @NotBlank(message = "회차 제목을 입력하세요.")
        @CodePointLength(max = 200, message = "회차 제목은 200자 이하여야 합니다.") String title,
        @NotBlank(message = "계획 날짜를 입력하세요.") String planDate,
        String startsAt,
        String endsAt,
        @NotNull(message = "자동 시작을 사용할지 선택하세요.") Boolean autoStart,
        @NotNull(message = "회차 버전이 필요합니다.") @PositiveOrZero Long version,
        boolean reselectAutoStart,
        JsonNode tagIds
    ) {
        public OccurrenceEditRequest {
            if (title != null) {
                title = title.strip();
            }
        }
    }

    public record ApplyForwardRequest(
        @NotNull(message = "회차 버전이 필요합니다.") @PositiveOrZero Long version,
        @NotNull(message = "루틴 버전이 필요합니다.") @PositiveOrZero Long routineVersion,
        @NotBlank(message = "루틴 제목을 입력하세요.") String title,
        @NotEmpty(message = "반복할 요일을 선택하세요.") List<@NotNull String> weekdays,
        @Valid ClockTime start,
        @Valid ClockTime end,
        @NotNull(message = "자동 시작을 사용할지 선택하세요.") Boolean autoStart,
        JsonNode tagIds
    ) {
        public RuleInput ruleInput() {
            return toRuleInput(title, weekdays, start, end, autoStart, tagIds);
        }
    }

    public record ClockTime(
        @NotBlank(message = "시각을 입력하세요.") String time,
        @NotNull(message = "당일 또는 다음 날을 선택하세요.") JsonNode dayOffset
    ) {
    }

    private static RuleInput toRuleInput(String title, List<String> weekdays, ClockTime start, ClockTime end,
                                         boolean autoStart, JsonNode tagIds) {
        List<Weekday> days;
        try {
            days = weekdays.stream().map(Weekday::valueOf).toList();
        } catch (IllegalArgumentException exception) {
            throw new RoutineValidationException("반복 요일은 MON부터 SUN까지 지정하세요.");
        }
        return new RuleInput(title, days, parseTime(start, "시작 시각"), parseTime(end, "종료 시각"), autoStart,
            TagRequestValues.ids(tagIds));
    }

    private static TimeOnPlanDate parseTime(ClockTime input, String field) {
        if (input == null) {
            return null;
        }
        if (!input.dayOffset().isIntegralNumber() || !input.dayOffset().canConvertToInt()) {
            throw new RoutineValidationException("시각은 당일 또는 다음 날로 지정하세요.");
        }
        try {
            return new TimeOnPlanDate(LocalTime.parse(input.time(), RULE_TIME), input.dayOffset().intValue());
        } catch (DateTimeParseException exception) {
            throw new RoutineValidationException(field + "을 HH:mm 형식의 24시간제로 입력하세요.");
        }
    }
}
