package com.align.infra.scheduling;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.concurrent.TimeUnit;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.align.domain.routine.service.RoutineOccurrenceService;
import com.align.domain.schedule.service.ScheduleService;

@Component
public class PlannerAutoStartJob {

    private final RoutineOccurrenceService occurrences;
    private final ScheduleService schedules;
    private final Clock clock;

    public PlannerAutoStartJob(RoutineOccurrenceService occurrences, ScheduleService schedules, Clock clock) {
        this.occurrences = occurrences;
        this.schedules = schedules;
        this.clock = clock;
    }

    @Scheduled(fixedDelay = 5, timeUnit = TimeUnit.SECONDS)
    @Transactional
    public void startDueEvents() {
        Instant now = clock.instant();
        LocalDate today = LocalDate.ofInstant(now, ScheduleService.TIME_ZONE);
        occurrences.ensureRange(today.minusDays(1), today);
        schedules.startDueEvents(now);
    }
}
