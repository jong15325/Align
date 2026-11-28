package com.align.domain.tag.controller;

import java.util.ArrayList;
import java.util.List;

import com.align.domain.tag.service.TagService.TagValidationException;
import com.fasterxml.jackson.databind.JsonNode;

public final class TagRequestValues {

    private TagRequestValues() {
    }

    public static Long id(String value) {
        if (value == null) {
            return null;
        }
        if (value.matches("[0-9]+")) {
            try {
                long id = Long.parseLong(value);
                if (id > 0) {
                    return id;
                }
            } catch (NumberFormatException ignored) {
            }
        }
        throw invalidId();
    }

    public static List<Long> ids(JsonNode value) {
        if (value == null) {
            return null;
        }
        if (!value.isArray()) {
            throw new TagValidationException("태그 ID를 배열로 입력하세요.");
        }
        List<Long> ids = new ArrayList<>();
        for (JsonNode item : value) {
            if (item.isTextual()) {
                ids.add(id(item.textValue()));
            } else if (item.isIntegralNumber() && item.canConvertToLong() && item.longValue() > 0) {
                ids.add(item.longValue());
            } else {
                throw invalidId();
            }
        }
        return ids;
    }

    private static TagValidationException invalidId() {
        return new TagValidationException("태그 ID는 양의 정수여야 합니다.");
    }
}
