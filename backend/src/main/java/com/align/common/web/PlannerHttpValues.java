package com.align.common.web;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.fasterxml.jackson.databind.JsonNode;

public final class PlannerHttpValues {

    private static final DateTimeFormatter MINUTE_FORMAT = DateTimeFormatter.ofPattern("uuuu-MM-dd'T'HH:mm")
        .withResolverStyle(ResolverStyle.STRICT);

    private PlannerHttpValues() {
    }

    public static LocalDate date(String value, String field) {
        if (value == null) {
            return null;
        }
        try {
            LocalDate parsed = LocalDate.parse(value);
            if (value.length() == 10 && supportedYear(parsed.getYear())) {
                return parsed;
            }
        } catch (DateTimeParseException ignored) {
        }
        throw invalid(field + "를 YYYY-MM-DD 형식으로 입력하세요.");
    }

    public static LocalDateTime dateTime(String value, String field) {
        return dateTime(value, field, DateTimeFormatter.ISO_LOCAL_DATE_TIME);
    }

    public static LocalDateTime strictMinuteDateTime(String value, String field) {
        return dateTime(value, field, MINUTE_FORMAT);
    }

    private static LocalDateTime dateTime(String value, String field, DateTimeFormatter format) {
        if (value == null) {
            return null;
        }
        try {
            LocalDateTime parsed = LocalDateTime.parse(value, format);
            if (supportedYear(parsed.getYear()) && parsed.getSecond() == 0 && parsed.getNano() == 0) {
                return parsed;
            }
        } catch (DateTimeParseException ignored) {
        }
        throw invalid(field + "을 시간대 없이 YYYY-MM-DDTHH:mm 형식으로 입력하세요.");
    }

    public static String text(JsonNode value, String field) {
        if (value == null) {
            return null;
        }
        if (!value.isTextual()) {
            throw invalid(field + "을 문자열로 입력하세요.");
        }
        return value.textValue();
    }

    public static boolean booleanValue(String value, String field) {
        if ("true".equals(value)) {
            return true;
        }
        if ("false".equals(value)) {
            return false;
        }
        throw invalid(field + "는 true 또는 false로 입력하세요.");
    }

    private static boolean supportedYear(int year) {
        return year >= 1000 && year <= 9999;
    }

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
