package com.align.domain.share.dto;

import java.time.Instant;
import java.time.LocalDate;

public record ScheduleShareMetadataResponse(LocalDate planDate, Instant createdAt, Instant expiresAt, boolean showTitles) {
}
