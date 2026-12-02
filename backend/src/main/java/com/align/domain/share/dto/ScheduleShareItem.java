package com.align.domain.share.dto;

import java.time.LocalDateTime;

import com.fasterxml.jackson.annotation.JsonFormat;

public record ScheduleShareItem(
    String title,
    @JsonFormat(shape = JsonFormat.Shape.STRING) LocalDateTime startsAt,
    @JsonFormat(shape = JsonFormat.Shape.STRING) LocalDateTime endsAt
) {
}
