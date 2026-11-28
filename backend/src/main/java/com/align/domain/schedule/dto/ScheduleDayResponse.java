package com.align.domain.schedule.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.entity.ScheduleStatus;

public record ScheduleDayResponse(LocalDate date, String timeZone, List<Item> items) {

    public record Item(String id, String title, LocalDateTime startsAt, LocalDateTime endsAt,
                       ScheduleStatus status, boolean autoStart, Instant completedAt, long version) {
        public static Item from(ScheduleEvent event) {
            ScheduleResponse response = ScheduleResponse.from(event);
            return new Item(response.id(), response.title(), response.startsAt(), response.endsAt(),
                response.status(), response.autoStart(), response.completedAt(), response.version());
        }
    }
}
