package com.align.domain.calendar.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import com.align.domain.schedule.dto.ScheduleResponse;
import com.align.domain.task.dto.TaskResponse;
import com.fasterxml.jackson.annotation.JsonValue;

public record CalendarTodayResponse(
    LocalDate planDate,
    String timeZone,
    Instant serverNow,
    List<Item> timeline,
    List<Item> untimed,
    List<Item> remaining,
    ScheduleResponse now,
    Item next
) {
    public sealed interface Item permits ScheduleItem, TaskItem {
        String kind();

        String id();

        LocalDateTime startsAt();
    }

    public record ScheduleItem(@JsonValue ScheduleResponse response) implements Item {
        @Override
        public String kind() {
            return response.kind();
        }

        @Override
        public String id() {
            return response.id();
        }

        @Override
        public LocalDateTime startsAt() {
            return response.startsAt();
        }
    }

    public record TaskItem(@JsonValue TaskResponse response) implements Item {
        @Override
        public String kind() {
            return response.kind();
        }

        @Override
        public String id() {
            return response.id();
        }

        @Override
        public LocalDateTime startsAt() {
            return response.startsAt();
        }
    }
}
