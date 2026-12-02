package com.align.domain.share.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record PublicScheduleShareResponse(
    LocalDate planDate, Instant createdAt, Instant expiresAt, List<ScheduleShareItem> items
) {
}
