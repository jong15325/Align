package com.align.domain.schedule.service;

import static com.align.support.PlannerMemberTestConfiguration.MEMBER_ID;
import static com.align.domain.schedule.entity.ScheduleStatus.COMPLETED;
import static com.align.domain.schedule.entity.ScheduleStatus.IN_PROGRESS;
import static com.align.domain.schedule.entity.ScheduleStatus.SCHEDULED;
import static com.align.domain.schedule.entity.ScheduleStatus.SKIPPED;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.repository.ScheduleRepository;
import com.align.domain.schedule.repository.ScheduleSummaryRepository;
import com.align.domain.schedule.service.ScheduleService.ScheduleValidationException;
import com.align.domain.schedule.service.ScheduleService.ScheduleVersionConflictException;
import com.align.domain.tag.service.TagService;
import com.align.domain.task.service.TaskLinkService;

import jakarta.persistence.EntityManager;

@ExtendWith(MockitoExtension.class)
class ScheduleServiceTest {

    private static final LocalDate PLAN_DATE = LocalDate.of(2026, 11, 28);
    private static final LocalDate ACTUAL_DATE = PLAN_DATE.plusDays(1);
    private static final LocalDateTime LATE_START = PLAN_DATE.atTime(23, 30);
    private static final LocalDateTime AFTER_MIDNIGHT = ACTUAL_DATE.atTime(1, 30);
    private static final LocalDateTime ACTUAL_START_UTC = LocalDateTime.of(2026, 11, 28, 15, 30);
    private static final Instant BEFORE_END = Instant.parse("2026-11-28T16:29:59.999999Z");
    private static final Instant AT_END = Instant.parse("2026-11-28T16:30:00Z");

    @Mock
    private ScheduleRepository repository;

    @Mock
    private ScheduleSummaryRepository summaries;

    @Mock
    private TaskLinkService taskLinks;

    @Mock
    private TagService tags;

    @Mock
    private EntityManager entityManager;

    @Test
    void reachedEndAndStartWithoutEndAreRemainingForTheirPlanDate() {
        ScheduleEvent scheduled = event("종료 시각 있음", LATE_START, AFTER_MIDNIGHT);
        ScheduleEvent running = event("진행 중인 자정 횡단", LATE_START, AFTER_MIDNIGHT);
        running.changeStatus(IN_PROGRESS, ACTUAL_START_UTC, false);
        ScheduleEvent noEnd = event("종료 시각 없음", AFTER_MIDNIGHT, null);
        ScheduleEvent noEndRunning = event("진행 중이고 종료 시각 없음", AFTER_MIDNIGHT, null);
        noEndRunning.changeStatus(IN_PROGRESS, ACTUAL_START_UTC, false);
        ScheduleEvent completed = event("완료", LATE_START, AFTER_MIDNIGHT);
        completed.changeStatus(COMPLETED, ACTUAL_START_UTC, false);
        ScheduleEvent skipped = event("건너뜀", LATE_START, AFTER_MIDNIGHT);
        skipped.changeStatus(SKIPPED, ACTUAL_START_UTC, false);
        List<ScheduleEvent> timeline = List.of(scheduled, running, completed, skipped, noEnd, noEndRunning);
        when(repository.findOnPlanDate(MEMBER_ID, PLAN_DATE)).thenReturn(timeline);

        assertThat(serviceAt(BEFORE_END).findToday(MEMBER_ID, PLAN_DATE, BEFORE_END).remaining()).isEmpty();
        ScheduleService.TodaySchedule reached = serviceAt(AT_END).findToday(MEMBER_ID, PLAN_DATE, AT_END);

        assertThat(reached.items()).isEqualTo(timeline);
        assertThat(reached.remaining()).containsExactly(scheduled, running, noEnd);
        assertThat(reached.now()).isNull();
        assertThat(reached.next()).isNull();
        verifyNoInteractions(summaries);
    }

    @Test
    void todayIncludesCarryoverOnlyInSummaryAndUsesActualSeoulTimeForNext() {
        ScheduleEvent carryover = event("전날 계획", LATE_START, AFTER_MIDNIGHT);
        ScheduleEvent today = new ScheduleEvent(MEMBER_ID, "오늘 계획", ACTUAL_DATE, AFTER_MIDNIGHT, null, false);
        LocalDateTime seoulNow = ACTUAL_DATE.atTime(1, 29, 59, 999999000);
        when(repository.findOnPlanDate(MEMBER_ID, ACTUAL_DATE)).thenReturn(List.of(today));
        when(summaries.findNow(MEMBER_ID)).thenReturn(carryover);
        when(summaries.findNext(MEMBER_ID, ACTUAL_DATE, seoulNow)).thenReturn(today);

        ScheduleService.TodaySchedule response = serviceAt(BEFORE_END).findToday(MEMBER_ID, ACTUAL_DATE, BEFORE_END);

        assertThat(response.items()).containsExactly(today);
        assertThat(response.now()).isSameAs(carryover);
        assertThat(response.next()).isSameAs(today);
        assertThat(response.serverNow()).isEqualTo(BEFORE_END);
    }

    @Test
    void restoringWhileDueKeepsTheScheduleHeldThroughATitleEditAndAllowsExplicitReselection() {
        ScheduleEvent event = event("자정 횡단", LATE_START, AFTER_MIDNIGHT);
        event.changeStatus(IN_PROGRESS, ACTUAL_START_UTC, false);
        when(repository.findOneOffForUpdate(MEMBER_ID, 1L)).thenReturn(Optional.of(event));
        ScheduleService service = serviceAt(BEFORE_END);

        service.changeStatus(MEMBER_ID, 1L, SCHEDULED, 0);
        assertThat(event.getStatus()).isEqualTo(SCHEDULED);
        assertThat(event.getStartedAtUtc()).isNull();
        assertThat(ReflectionTestUtils.getField(event, "autoStartHeld")).isEqualTo(true);

        service.edit(MEMBER_ID, 1L, "제목 수정", PLAN_DATE, LATE_START, AFTER_MIDNIGHT, true, false, 0, null);
        assertThat(ReflectionTestUtils.getField(event, "autoStartHeld")).isEqualTo(true);

        service.edit(MEMBER_ID, 1L, "제목 수정", PLAN_DATE, LATE_START, AFTER_MIDNIGHT, true, true, 0, null);
        assertThat(ReflectionTestUtils.getField(event, "autoStartHeld")).isEqualTo(false);
    }

    @Test
    void restoringAtTheEndAndAtActualStartDateMidnightDoesNotSetHold() {
        ScheduleEvent timed = event("자정 횡단", LATE_START, AFTER_MIDNIGHT);
        ScheduleEvent noEnd = event("종료 시각 없음", AFTER_MIDNIGHT, null);
        timed.changeStatus(IN_PROGRESS, ACTUAL_START_UTC, false);
        noEnd.changeStatus(IN_PROGRESS, ACTUAL_START_UTC, false);
        when(repository.findOneOffForUpdate(MEMBER_ID, 1L)).thenReturn(Optional.of(timed));
        when(repository.findOneOffForUpdate(MEMBER_ID, 2L)).thenReturn(Optional.of(noEnd));

        serviceAt(AT_END).changeStatus(MEMBER_ID, 1L, SCHEDULED, 0);
        serviceAt(Instant.parse("2026-11-29T15:00:00Z")).changeStatus(MEMBER_ID, 2L, SCHEDULED, 0);

        assertThat(ReflectionTestUtils.getField(timed, "autoStartHeld")).isEqualTo(false);
        assertThat(ReflectionTestUtils.getField(noEnd, "autoStartHeld")).isEqualTo(false);
    }

    @Test
    void actualStartAndCompletionStayUnchangedOnRepeatedActions() {
        ScheduleEvent event = event("일정", LATE_START, AFTER_MIDNIGHT);
        when(repository.findOneOffForUpdate(MEMBER_ID, 1L)).thenReturn(Optional.of(event));

        serviceAt(ACTUAL_START_UTC.toInstant(ZoneOffset.UTC)).changeStatus(MEMBER_ID, 1L, IN_PROGRESS, 0);
        serviceAt(BEFORE_END).changeStatus(MEMBER_ID, 1L, IN_PROGRESS, 0);
        assertThat(event.getStartedAtUtc()).isEqualTo(ACTUAL_START_UTC);

        serviceAt(AT_END).changeStatus(MEMBER_ID, 1L, COMPLETED, 0);
        serviceAt(AT_END.plusSeconds(30)).changeStatus(MEMBER_ID, 1L, COMPLETED, 0);
        assertThat(event.getCompletedAtUtc()).isEqualTo(LocalDateTime.ofInstant(AT_END, ZoneOffset.UTC));
        assertThat(event.getStartedAtUtc()).isEqualTo(ACTUAL_START_UTC);

        assertThatThrownBy(() -> serviceAt(AT_END).changeStatus(MEMBER_ID, 1L, IN_PROGRESS, 0))
            .isInstanceOf(ScheduleValidationException.class);
    }

    @Test
    void schedulerPassesOneClockSampleInSeoulAndUtcToItsAtomicUpdate() {
        serviceAt(BEFORE_END).startDueEvents(MEMBER_ID, BEFORE_END);

        verify(repository).startDueEvents(MEMBER_ID, SCHEDULED, IN_PROGRESS, ACTUAL_DATE.atTime(1, 29, 59, 999999000),
            LocalDateTime.ofInstant(BEFORE_END, ZoneOffset.UTC), ACTUAL_DATE.atStartOfDay());
    }

    @Test
    void createDefaultsPlanDateToActualStartDateWhenOmitted() {
        when(repository.saveAndFlush(any(ScheduleEvent.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ScheduleEvent created = serviceAt(AT_END).create(MEMBER_ID, "자정 이후 일정", null, AFTER_MIDNIGHT, null, false, null);

        assertThat(created.getPlanDate()).isEqualTo(ACTUAL_DATE);
    }

    @Test
    void rejectsTimesOutsidePlanDateAndTheNextDay() {
        ScheduleService service = serviceAt(AT_END);

        assertThatThrownBy(() -> service.create(MEMBER_ID, "일정", PLAN_DATE, LATE_START.minusDays(1), null, false, null))
            .isInstanceOf(ScheduleValidationException.class);
        assertThatThrownBy(() -> service.create(MEMBER_ID, "일정", PLAN_DATE, AFTER_MIDNIGHT, AFTER_MIDNIGHT.plusDays(1), false, null))
            .isInstanceOf(ScheduleValidationException.class);
        assertThatThrownBy(() -> service.create(MEMBER_ID, "일정", PLAN_DATE, AFTER_MIDNIGHT, AFTER_MIDNIGHT, false, null))
            .isInstanceOf(ScheduleValidationException.class);
        verifyNoInteractions(repository);
    }

    @Test
    void negativeVersionIsRejectedBeforeLookingUpTheSchedule() {
        assertThatThrownBy(() -> serviceAt(AT_END).delete(MEMBER_ID, 1L, -1))
            .isInstanceOf(ScheduleValidationException.class)
            .hasMessage("일정 버전은 0 이상이어야 합니다.");
        verifyNoInteractions(repository);
    }

    @Test
    void staleVersionConflictsBeforeAValidDeleteDetachesLinks() {
        ScheduleEvent event = event("일정", LATE_START, null);
        when(repository.findOneOffForUpdate(MEMBER_ID, 1L)).thenReturn(Optional.of(event));

        assertThatThrownBy(() -> serviceAt(AT_END).delete(MEMBER_ID, 1L, 1))
            .isInstanceOfSatisfying(ScheduleVersionConflictException.class,
                conflict -> assertThat(conflict.getCurrentVersion()).isZero());
        assertThat(ReflectionTestUtils.getField(event, "deletedAtUtc")).isNull();
        verifyNoInteractions(taskLinks);

        serviceAt(AT_END).delete(MEMBER_ID, 1L, 0);
        verify(taskLinks).detachParents(MEMBER_ID, List.of(event));
        assertThat(event.isLinkable()).isFalse();
    }

    private ScheduleService serviceAt(Instant instant) {
        return new ScheduleService(repository, summaries, Clock.fixed(instant, ZoneOffset.UTC), taskLinks, tags, entityManager);
    }

    private ScheduleEvent event(String title, LocalDateTime startsAt, LocalDateTime endsAt) {
        return new ScheduleEvent(MEMBER_ID, title, PLAN_DATE, startsAt, endsAt, true);
    }
}
