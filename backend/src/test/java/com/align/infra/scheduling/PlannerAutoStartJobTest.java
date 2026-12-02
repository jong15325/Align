package com.align.infra.scheduling;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import com.align.domain.routine.service.RoutineOccurrenceService;
import com.align.domain.schedule.service.ScheduleService;

class PlannerAutoStartJobTest {

    @Test
    void rollsBackOneMembersWorkAndContinuesWithTheNextMember() {
        Instant now = Instant.parse("2026-12-31T15:01:00Z");
        LocalDate yesterday = LocalDate.of(2026, 12, 31);
        LocalDate today = yesterday.plusDays(1);
        var schedules = mock(ScheduleService.class);
        var occurrences = mock(RoutineOccurrenceService.class);
        var transactions = mock(PlatformTransactionManager.class);
        var firstTransaction = new SimpleTransactionStatus();
        var secondTransaction = new SimpleTransactionStatus();
        when(schedules.findAutoStartMemberIds(now)).thenReturn(List.of(41L, 52L));
        when(transactions.getTransaction(any())).thenReturn(firstTransaction, secondTransaction);
        doThrow(new IllegalStateException("first transaction failed")).when(occurrences).ensureRange(41L, yesterday, today);

        new PlannerAutoStartJob(occurrences, schedules, Clock.fixed(now, ZoneOffset.UTC), transactions).startDueEvents();

        var order = inOrder(occurrences, schedules, transactions);
        order.verify(occurrences).ensureRange(41L, yesterday, today);
        order.verify(transactions).rollback(firstTransaction);
        order.verify(occurrences).ensureRange(52L, yesterday, today);
        order.verify(schedules).startDueEvents(52L, now);
        order.verify(transactions).commit(secondTransaction);
        verify(schedules, never()).startDueEvents(41L, now);
    }
}
