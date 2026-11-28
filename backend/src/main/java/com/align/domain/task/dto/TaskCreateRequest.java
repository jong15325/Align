package com.align.domain.task.dto;

import com.fasterxml.jackson.databind.JsonNode;

public record TaskCreateRequest(JsonNode title) {
}
