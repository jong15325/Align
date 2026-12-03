package com.align.domain.tag.dto;

import com.fasterxml.jackson.databind.JsonNode;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public final class TagRequests {

    private TagRequests() {
    }

    public record CreateRequest(JsonNode name, JsonNode color) {
    }

    public record UpdateRequest(JsonNode name, JsonNode color,
                                @NotNull(message = "태그 버전이 필요합니다.")
                                @PositiveOrZero(message = "태그 버전은 0 이상이어야 합니다.") Long version) {
    }
}
