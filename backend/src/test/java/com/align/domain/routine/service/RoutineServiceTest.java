package com.align.domain.routine.service;

import static com.align.support.PlannerMemberTestConfiguration.MEMBER_ID;
import static com.align.domain.routine.entity.RoutineRule.Weekday.MON;
import static com.align.domain.routine.entity.RoutineRule.Weekday.TUE;
import static com.align.domain.schedule.entity.ScheduleStatus.COMPLETED;
import static com.align.domain.schedule.entity.ScheduleStatus.IN_PROGRESS;
import static com.align.domain.schedule.entity.ScheduleStatus.SKIPPED;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.align.domain.routine.dto.RoutineResponse;
import com.align.domain.routine.entity.Routine;
import com.align.domain.routine.entity.RoutinePause;
import com.align.domain.routine.entity.RoutineRule;
import com.align.domain.routine.entity.RoutineRule.TimeOnPlanDate;
import com.align.domain.routine.repository.RoutinePauseRepository;
import com.align.domain.routine.repository.RoutineRepository;
import com.align.domain.routine.repository.RoutineRuleRepository;
import com.align.domain.routine.service.RoutineService.RuleInput;
import com.align.domain.routine.service.RoutineService.RoutineNotFoundException;
import com.align.domain.routine.service.RoutineService.RoutineValidationException;
import com.align.domain.routine.service.RoutineService.RoutineVersionConflictException;
import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.repository.ScheduleRepository;
import com.align.domain.tag.dto.TagResponse;
import com.align.domain.tag.service.TagService;
import com.align.domain.task.service.TaskLinkService;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

@ExtendWith(MockitoExtension.class)
class RoutineServiceTest {

    private static final LocalDate MONDAY = LocalDate.of(2026, 11, 30);
    private static final LocalDate TUESDAY = MONDAY.plusDays(1);
    private static final TimeOnPlanDate NEXT_DAY_START = new TimeOnPlanDate(LocalTime.of(1, 30), 1);
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-11-29T15:00:00Z"), ZoneOffset.UTC);

    @Mock
    private RoutineRepository routines;

    @Mock
    private RoutineRuleRepository rules;

    @Mock
    private RoutinePauseRepository pauses;

    @Mock
    private ScheduleRepository events;

    @Mock
    private EntityManager entityManager;

    @Mock
    private TagService tags;

    @Mock
    private TaskLinkService taskLinks;

    private RoutineService service;

    @BeforeEach
    void setUp() {
        service = new RoutineService(routines, rules, pauses, events, entityManager, CLOCK, tags, taskLinks);
    }

    @Test
    void ruleChangePreservesExceptionalAndRecordedOccurrencesAndReusesSuppressedId() {
        Routine routine = routine(MONDAY.minusDays(14));
        RoutineRule initial = rule(11L, routine.getStartsOn(), MON.mask() | TUE.mask());
        RoutineRule tuesdayRule = rule(12L, MONDAY, TUE.mask());
        RoutineRule mondayRule = rule(13L, MONDAY, MON.mask());
        LocalDate laterMonday = MONDAY.plusWeeks(1);
        LocalDate movedDate = MONDAY.minusDays(1);
        ScheduleEvent basic = event(101L, MONDAY);
        ScheduleEvent moved = event(102L, laterMonday);
        moved.editOccurrence("직접 수정", movedDate, null, null, false, false);
        ScheduleEvent overridden = event(106L, laterMonday.plusWeeks(4));
        overridden.editOccurrence("직접 수정한 태그", laterMonday.plusWeeks(4), null, null, false, false);
        overridden.overrideTags();
        ScheduleEvent running = event(103L, laterMonday.plusWeeks(1));
        running.changeStatus(IN_PROGRESS, MONDAY.atStartOfDay(), false);
        ScheduleEvent completed = event(104L, laterMonday.plusWeeks(2));
        completed.changeStatus(COMPLETED, MONDAY.atStartOfDay(), false);
        ScheduleEvent skipped = event(105L, laterMonday.plusWeeks(3));
        skipped.changeStatus(SKIPPED, MONDAY.atStartOfDay(), false);
        when(routines.findForUpdate(MEMBER_ID, 1L)).thenReturn(Optional.of(routine));
        when(rules.findCurrentRulesForUpdate(MEMBER_ID, 1L)).thenReturn(List.of(initial))
            .thenReturn(List.of(tuesdayRule, initial))
            .thenReturn(List.of(tuesdayRule, initial))
            .thenReturn(List.of(mondayRule, initial));
        when(rules.saveAndFlush(any(RoutineRule.class))).thenAnswer(invocation -> {
            RoutineRule savedRule = invocation.getArgument(0);
            ReflectionTestUtils.setField(savedRule, "id", savedRule.getWeekdays().contains(TUE) ? 12L : 13L);
            return savedRule;
        });
        when(events.findOccurrencesForUpdateFrom(MEMBER_ID, 1L, MONDAY)).thenReturn(
            List.of(basic, moved, running, completed, skipped, overridden));
        TagResponse inherited = new TagResponse("7", "업무", "blue", 0);
        when(tags.findRoutineRuleTags(MEMBER_ID, List.of(12L))).thenReturn(Map.of(12L, List.of(inherited)));
        advanceVersionWhenForced(routine);

        RoutineResponse excluded = service.changeRule(MEMBER_ID, 1L, MONDAY, 0,
            new RuleInput("화요일", List.of(TUE), NEXT_DAY_START, null, true, List.of(7L)));

        assertThat(excluded.version()).isEqualTo(1L);
        assertThat(excluded.rule().start()).isEqualTo(new RoutineResponse.Time("01:30", 1));
        assertThat(excluded.rule().tags()).containsExactly(inherited);
        verify(tags).replaceRoutineRuleTags(MEMBER_ID, 12L, List.of(7L));
        assertThat(basic.isSuppressed()).isTrue();
        assertThat(moved.getTitle()).isEqualTo("직접 수정");
        assertThat(moved.getPlanDate()).isEqualTo(movedDate);
        assertThat(moved.getOriginalPlanDate()).isEqualTo(laterMonday);
        assertThat(List.of(moved, running, completed, skipped, overridden)).noneMatch(ScheduleEvent::isSuppressed);
        assertThat(moved.getRoutineRuleId()).isEqualTo(12L);
        assertThat(List.of(running, completed, skipped, overridden)).allMatch(event -> event.getRoutineRuleId() == 11L);

        RoutineResponse restored = service.changeRule(MEMBER_ID, 1L, MONDAY, excluded.version(),
            new RuleInput("월요일", List.of(MON), NEXT_DAY_START, null, true));

        assertThat(restored.version()).isEqualTo(2L);
        assertThat(basic.isSuppressed()).isFalse();
        assertThat(basic.getId()).isEqualTo(101L);
        assertThat(basic.getRoutineRuleId()).isEqualTo(13L);
        assertThat(basic.getStartsAt()).isEqualTo(TUESDAY.atTime(1, 30));
        assertThat(moved.getRoutineRuleId()).isEqualTo(13L);
        verify(tags).copyRoutineRuleTags(MEMBER_ID, 12L, 13L);
    }

    @Test
    void removingRuleEndTimeKeepsCompletedAndIndividuallyEditedTimes() {
        Routine routine = routine(MONDAY.minusWeeks(1));
        TimeOnPlanDate start = new TimeOnPlanDate(LocalTime.of(1, 30), 0);
        TimeOnPlanDate end = new TimeOnPlanDate(LocalTime.of(8, 20), 0);
        RoutineRule initial = new RoutineRule(MEMBER_ID, 1L, routine.getStartsOn(), "루틴",
            MON.mask() | TUE.mask(), start, end, false);
        ReflectionTestUtils.setField(initial, "id", 11L);
        RoutineRule revision = new RoutineRule(MEMBER_ID, 1L, MONDAY, "루틴",
            MON.mask() | TUE.mask(), start, null, false);
        ReflectionTestUtils.setField(revision, "id", 12L);

        ScheduleEvent completed = ScheduleEvent.occurrence(MEMBER_ID, 1L, 11L, "루틴", MONDAY,
            initial.startsAt(MONDAY), initial.endsAt(MONDAY), false);
        completed.changeStatus(IN_PROGRESS, MONDAY.atTime(1, 30), false);
        completed.changeStatus(COMPLETED, MONDAY.atTime(8, 20), false);
        ScheduleEvent basic = ScheduleEvent.occurrence(MEMBER_ID, 1L, 11L, "루틴", TUESDAY,
            initial.startsAt(TUESDAY), initial.endsAt(TUESDAY), false);
        LocalDate exceptionDate = MONDAY.plusWeeks(1);
        ScheduleEvent exception = ScheduleEvent.occurrence(MEMBER_ID, 1L, 11L, "루틴", exceptionDate,
            initial.startsAt(exceptionDate), initial.endsAt(exceptionDate), false);
        exception.editOccurrence("개별 편집한 루틴", exceptionDate, initial.startsAt(exceptionDate),
            initial.endsAt(exceptionDate), false, false);

        when(routines.findForUpdate(MEMBER_ID, 1L)).thenReturn(Optional.of(routine));
        when(rules.findCurrentRulesForUpdate(MEMBER_ID, 1L)).thenReturn(List.of(initial))
            .thenReturn(List.of(revision));
        when(rules.saveAndFlush(any(RoutineRule.class))).thenAnswer(invocation -> {
            RoutineRule savedRule = invocation.getArgument(0);
            ReflectionTestUtils.setField(savedRule, "id", revision.getId());
            return savedRule;
        });
        when(events.findOccurrencesForUpdateFrom(MEMBER_ID, 1L, MONDAY)).thenReturn(List.of(completed, basic, exception));

        RoutineResponse saved = service.changeRule(MEMBER_ID, 1L, MONDAY, 0,
            new RuleInput("루틴", List.of(MON, TUE), start, null, false));

        assertThat(saved.rule().end()).isNull();
        assertThat(basic.getEndsAt()).isNull();
        assertThat(completed.getEndsAt()).isEqualTo(initial.endsAt(MONDAY));
        assertThat(completed.getStatus()).isEqualTo(COMPLETED);
        assertThat(completed.getStartedAtUtc()).isEqualTo(MONDAY.atTime(1, 30));
        assertThat(completed.getCompletedAtUtc()).isEqualTo(MONDAY.atTime(8, 20));
        assertThat(exception.getEndsAt()).isEqualTo(initial.endsAt(exceptionDate));
    }

    @Test
    void tagFilterUsesTheDisplayedRuleRatherThanAnUpcomingRule() {
        Routine routine = routine(MONDAY);
        RoutineRule current = rule(11L, MONDAY, MON.mask());
        RoutineRule upcoming = rule(12L, TUESDAY, TUE.mask());
        TagResponse reading = new TagResponse("7", "독서", "pink", 0);
        TagResponse exercise = new TagResponse("8", "운동", "green", 0);
        when(routines.findByMemberIdAndDeletedAtUtcIsNullOrderByIdAsc(MEMBER_ID)).thenReturn(List.of(routine));
        when(rules.findCurrentRules(MEMBER_ID)).thenReturn(List.of(upcoming, current));
        when(tags.findRoutineRuleTags(MEMBER_ID, List.of(12L, 11L))).thenReturn(Map.of(11L, List.of(reading), 12L, List.of(exercise)));

        assertThat(service.findAll(MEMBER_ID, 7L)).singleElement().satisfies(result ->
            assertThat(result.rule().tags()).containsExactly(reading));
        assertThat(service.findAll(MEMBER_ID, 8L)).isEmpty();
    }

    @Test
    void deletionRequiresAnEffectiveEndAndTheCurrentVersionAtSeoulMidnight() {
        Routine routine = routine(MONDAY.minusWeeks(1));
        ReflectionTestUtils.setField(routine, "version", 4L);
        when(routines.findForUpdate(MEMBER_ID, 1L)).thenReturn(Optional.of(routine));

        assertThatThrownBy(() -> service.delete(MEMBER_ID, 1L, 4)).isInstanceOf(RoutineValidationException.class);
        routine.endBefore(TUESDAY);
        assertThatThrownBy(() -> service.delete(MEMBER_ID, 1L, 4)).isInstanceOf(RoutineValidationException.class);
        routine.endBefore(MONDAY);
        assertThatThrownBy(() -> service.delete(MEMBER_ID, 1L, 3))
            .isInstanceOfSatisfying(RoutineVersionConflictException.class,
                conflict -> assertThat(conflict.getCurrentVersion()).isEqualTo(4L));
        assertThat(routine.isDeleted()).isFalse();

        service.delete(MEMBER_ID, 1L, 4);

        assertThat(routine.isDeleted()).isTrue();
        assertThat(routine.getEndsBefore()).isEqualTo(MONDAY);
        assertThatThrownBy(() -> service.delete(MEMBER_ID, 1L, 4)).isInstanceOf(RoutineNotFoundException.class);
        verifyNoInteractions(rules, pauses, events, entityManager, tags, taskLinks);
    }

    @Test
    void deletedRoutineKeepsItsHistoricalRuleAndOccurrenceDates() {
        LocalDate historicalMonday = MONDAY.minusWeeks(1);
        Routine routine = routine(historicalMonday);
        routine.endBefore(MONDAY);
        routine.delete(MONDAY.minusDays(1).atTime(15, 0));
        RoutineRule initial = rule(11L, historicalMonday, MON.mask());
        TagResponse reading = new TagResponse("7", "독서", "pink", 0);
        when(routines.findByMemberIdAndId(MEMBER_ID, 1L)).thenReturn(Optional.of(routine));
        when(rules.findByMemberIdAndRoutineIdAndSupersededAtUtcIsNullOrderByEffectiveFromDescIdDesc(MEMBER_ID, 1L)).thenReturn(List.of(initial));
        when(tags.findRoutineRuleTags(MEMBER_ID, List.of(11L))).thenReturn(Map.of(11L, List.of(reading)));

        RoutineResponse history = service.findById(MEMBER_ID, 1L, historicalMonday);

        assertThat(history.status()).isEqualTo(RoutineResponse.Status.ENDED);
        assertThat(history.rule().tags()).containsExactly(reading);
        RoutineCalendar calendar = new RoutineCalendar(routine, List.of(initial), List.of());
        assertThat(calendar.occurrenceRule(historicalMonday)).isSameAs(initial);
        assertThat(calendar.occurrenceRule(MONDAY)).isNull();
    }

    @Test
    void resumingSuppressesOnlyTheHalfOpenPausedDatesAndReturnsNewVersion() {
        Routine routine = routine(MONDAY);
        RoutineRule initial = rule(11L, MONDAY, MON.mask() | TUE.mask());
        RoutinePause openPause = new RoutinePause(MEMBER_ID, 1L, MONDAY);
        ScheduleEvent monday = event(101L, MONDAY);
        ScheduleEvent tuesday = event(102L, TUESDAY);
        when(routines.findForUpdate(MEMBER_ID, 1L)).thenReturn(Optional.of(routine));
        when(rules.findCurrentRulesForUpdate(MEMBER_ID, 1L)).thenReturn(List.of(initial));
        when(pauses.findPausesForUpdate(MEMBER_ID, 1L)).thenReturn(List.of()).thenReturn(List.of(openPause));
        when(pauses.save(any(RoutinePause.class))).thenReturn(openPause);
        when(events.findOccurrencesForUpdateFrom(MEMBER_ID, 1L, MONDAY)).thenReturn(List.of(monday, tuesday));
        when(events.findOccurrencesForUpdateFrom(MEMBER_ID, 1L, TUESDAY)).thenReturn(List.of(tuesday));
        advanceVersionWhenForced(routine);

        RoutineResponse paused = service.pause(MEMBER_ID, 1L, MONDAY, 0);
        assertThat(paused.status()).isEqualTo(RoutineResponse.Status.PAUSED);
        assertThat(paused.pausedFrom()).isEqualTo(MONDAY);
        assertThat(monday.isSuppressed()).isTrue();
        assertThat(tuesday.isSuppressed()).isTrue();

        RoutineResponse resumed = service.resume(MEMBER_ID, 1L, TUESDAY, paused.version());
        assertThat(resumed.status()).isEqualTo(RoutineResponse.Status.PAUSED);
        assertThat(resumed.pausedFrom()).isEqualTo(MONDAY);
        assertThat(resumed.resumedOn()).isEqualTo(TUESDAY);
        assertThat(resumed.version()).isEqualTo(2L);
        RoutineCalendar calendar = new RoutineCalendar(routine, List.of(initial), List.of(openPause));
        assertThat(calendar.occurrenceRule(MONDAY)).isNull();
        assertThat(calendar.nextPause(TUESDAY)).isNull();
        assertThat(monday.isSuppressed()).isTrue();
        assertThat(tuesday.isSuppressed()).isFalse();
        assertThat(tuesday.getId()).isEqualTo(102L);
    }

    @Test
    void ruleChangeRejectsStaleVersionAndPastSeoulDateBeforeTouchingEvents() {
        Routine routine = routine(MONDAY.minusWeeks(1));
        ReflectionTestUtils.setField(routine, "version", 4L);
        when(routines.findForUpdate(MEMBER_ID, 1L)).thenReturn(Optional.of(routine));
        RuleInput input = new RuleInput("월요일", List.of(MON), null, null, false);

        assertThatThrownBy(() -> service.changeRule(MEMBER_ID, 1L, MONDAY, 3, input))
            .isInstanceOfSatisfying(RoutineVersionConflictException.class,
                conflict -> assertThat(conflict.getCurrentVersion()).isEqualTo(4L));
        assertThatThrownBy(() -> service.changeRule(MEMBER_ID, 1L, MONDAY.minusDays(1), 4, input))
            .isInstanceOf(RoutineValidationException.class);
        verifyNoInteractions(rules, pauses, events, entityManager);
    }

    @Test
    void lastMySqlDayRejectsOnlyRulesWhoseTimeWouldNeedNextYear() {
        LocalDate lastDate = LocalDate.of(9999, 12, 31);
        Routine routine = routine(lastDate.minusDays(1));
        RoutineRule nextDay = new RoutineRule(MEMBER_ID, 1L, lastDate.minusDays(1), "다음 날", 127, NEXT_DAY_START, null, false);
        RoutineRule untimed = new RoutineRule(MEMBER_ID, 1L, lastDate.minusDays(1), "시간 미정", 127, null, null, false);

        RoutineCalendar crossYear = new RoutineCalendar(routine, List.of(nextDay), List.of());
        assertThat(crossYear.occurrenceRule(lastDate.minusDays(1))).isSameAs(nextDay);
        assertThat(crossYear.occurrenceRule(lastDate)).isNull();
        assertThat(new RoutineCalendar(routine, List.of(untimed), List.of()).occurrenceRule(lastDate)).isSameAs(untimed);
    }

    private void advanceVersionWhenForced(Routine routine) {
        doAnswer(invocation -> {
            ReflectionTestUtils.setField(routine, "version", routine.getVersion() + 1);
            return null;
        }).when(entityManager).lock(routine, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
    }

    private static Routine routine(LocalDate startsOn) {
        Routine routine = new Routine(MEMBER_ID, startsOn);
        ReflectionTestUtils.setField(routine, "id", 1L);
        return routine;
    }

    private static RoutineRule rule(long id, LocalDate date, int weekdays) {
        RoutineRule rule = new RoutineRule(MEMBER_ID, 1L, date, "규칙", weekdays, NEXT_DAY_START, null, true);
        ReflectionTestUtils.setField(rule, "id", id);
        return rule;
    }

    private static ScheduleEvent event(long id, LocalDate date) {
        ScheduleEvent event = ScheduleEvent.occurrence(MEMBER_ID, 1L, 11L, "기본 회차", date, null, null, false);
        ReflectionTestUtils.setField(event, "id", id);
        return event;
    }
}
