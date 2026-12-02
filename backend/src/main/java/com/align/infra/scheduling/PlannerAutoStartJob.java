package com.align.infra.scheduling;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import com.align.domain.routine.service.RoutineOccurrenceService;
import com.align.domain.schedule.service.ScheduleService;

@Component
public class PlannerAutoStartJob {

    private static final Logger log = LoggerFactory.getLogger(PlannerAutoStartJob.class);

    private final TransactionTemplate memberTransaction;
    private final RoutineOccurrenceService occurrences;
    private final ScheduleService schedules;
    private final Clock clock;

    public PlannerAutoStartJob(RoutineOccurrenceService occurrences, ScheduleService schedules, Clock clock,
                               PlatformTransactionManager transactionManager) {
        this.memberTransaction = new TransactionTemplate(transactionManager);
        this.memberTransaction.setIsolationLevel(TransactionDefinition.ISOLATION_READ_COMMITTED);
        this.occurrences = occurrences;
        this.schedules = schedules;
        this.clock = clock;
    }

    @Scheduled(fixedDelay = 5, timeUnit = TimeUnit.SECONDS)
    public void startDueEvents() {
        Instant now = clock.instant();
        LocalDate today = LocalDate.ofInstant(now, ScheduleService.TIME_ZONE);
        for (long memberId : schedules.findAutoStartMemberIds(now)) {
            try {
                memberTransaction.executeWithoutResult(status -> {
                    occurrences.ensureRange(memberId, today.minusDays(1), today);
                    schedules.startDueEvents(memberId, now);
                });
            } catch (RuntimeException failure) {
                log.error("Failed to start due events for member {}", memberId, failure);
            }
        }
    }
}
