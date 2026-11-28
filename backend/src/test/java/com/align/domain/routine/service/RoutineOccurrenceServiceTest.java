package com.align.domain.routine.service;

import static com.align.domain.routine.entity.RoutineRule.Weekday.MON;
import static com.align.domain.routine.entity.RoutineRule.Weekday.TUE;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.align.domain.routine.entity.Routine;
import com.align.domain.routine.entity.RoutineRule;
import com.align.domain.routine.service.RoutineService.RuleInput;
import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.repository.ScheduleRepository;
import com.align.domain.schedule.service.ScheduleService;
import com.align.domain.schedule.service.ScheduleService.ScheduleVersionConflictException;
import com.align.domain.tag.service.TagService;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

@ExtendWith(MockitoExtension.class)
class RoutineOccurrenceServiceTest {

    private static final LocalDate MONDAY = LocalDate.of(2026, 11, 30);
    private static final LocalDate TUESDAY = MONDAY.plusDays(1);

    @Mock
    private RoutineService routines;

    @Mock
    private ScheduleRepository events;

    @Mock
    private ScheduleService schedules;

    @Mock
    private TagService tags;

    @Mock
    private EntityManager entityManager;

    private RoutineOccurrenceService service;
    private Routine routine;
    private ScheduleEvent movedMonday;

    @BeforeEach
    void setUp() {
        service = new RoutineOccurrenceService(routines, events, schedules, tags, entityManager);
        routine = new Routine(MONDAY);
        ReflectionTestUtils.setField(routine, "id", 10L);
        movedMonday = ScheduleEvent.occurrence(10L, 30L, "월요일", MONDAY, null, null, false);
        movedMonday.editOccurrence("화요일로 이동", TUESDAY, null, null, false, false);
    }

    @Test
    void generationUsesOriginalDatesAndKeepsMovedAndRegularOccurrenceSeparate() {
        RoutineRule rule = new RoutineRule(10L, MONDAY, "기본 회차", MON.mask() | TUE.mask(), null, null, false);
        ReflectionTestUtils.setField(rule, "id", 30L);
        List<ScheduleEvent> storedEvents = new ArrayList<>(List.of(movedMonday));
        when(routines.findForUpdateBetween(MONDAY, TUESDAY)).thenReturn(List.of(routine));
        when(routines.calendarForUpdate(routine)).thenReturn(new RoutineCalendar(routine, List.of(rule), List.of()));
        when(events.findOccurrencesForUpdateBetween(10L, MONDAY, TUESDAY)).thenReturn(storedEvents);
        when(events.save(any(ScheduleEvent.class))).thenAnswer(invocation -> {
            ScheduleEvent created = invocation.getArgument(0);
            storedEvents.add(created);
            return created;
        });

        service.ensureRange(MONDAY, TUESDAY);
        service.ensureRange(MONDAY, TUESDAY);

        verify(events, times(1)).save(any(ScheduleEvent.class));
        assertThat(storedEvents).extracting(ScheduleEvent::getPlanDate).containsExactly(TUESDAY, TUESDAY);
        assertThat(storedEvents).extracting(ScheduleEvent::getOriginalPlanDate).containsExactly(MONDAY, TUESDAY);
        assertThat(storedEvents.getLast().getStartsAt()).isNull();
    }

    @Test
    void applyForwardUsesMovedOccurrencesOriginalDateAndBothVersions() {
        ReflectionTestUtils.setField(movedMonday, "version", 5L);
        when(events.findRoutineIdOfOccurrence(100L)).thenReturn(Optional.of(10L));
        when(routines.findForUpdate(10L)).thenReturn(routine);
        when(events.findVisibleOccurrenceForUpdate(100L)).thenReturn(Optional.of(movedMonday));
        RuleInput rule = new RuleInput("새 규칙", List.of(MON), null, null, false);

        assertThatThrownBy(() -> service.applyForward(100L, 4, 9, rule))
            .isInstanceOfSatisfying(ScheduleVersionConflictException.class,
                conflict -> assertThat(conflict.getCurrentVersion()).isEqualTo(5L));
        service.applyForward(100L, 5, 9, rule);

        verify(routines).changeRule(routine, MONDAY, 9, rule);
        verifyNoInteractions(schedules);
    }

    @Test
    void omittedTagsKeepInheritanceAndAnEmptyListRecordsAnOverride() {
        when(events.findRoutineIdOfOccurrence(100L)).thenReturn(Optional.of(10L));
        when(routines.findForUpdate(10L)).thenReturn(routine);
        when(events.findVisibleOccurrenceForUpdate(100L)).thenReturn(Optional.of(movedMonday));

        service.edit(100L, "이동한 회차", TUESDAY, null, null, false, false, 0, null);

        assertThat(movedMonday.isTagsOverridden()).isFalse();
        verifyNoInteractions(tags, entityManager);

        service.edit(100L, "이동한 회차", TUESDAY, null, null, false, false, 0, List.of());

        assertThat(movedMonday.isTagsOverridden()).isTrue();
        verify(tags).replaceScheduleTags(100L, List.of());
    }

    @Test
    void changingOnlyPreviouslyOverriddenTagsIncrementsOccurrenceVersion() {
        movedMonday.overrideTags();
        when(events.findRoutineIdOfOccurrence(100L)).thenReturn(Optional.of(10L));
        when(routines.findForUpdate(10L)).thenReturn(routine);
        when(events.findVisibleOccurrenceForUpdate(100L)).thenReturn(Optional.of(movedMonday));
        when(tags.replaceScheduleTags(100L, List.of(7L))).thenReturn(true);

        service.edit(100L, "화요일로 이동", TUESDAY, null, null, false, false, 0, List.of(7L));

        verify(entityManager).lock(movedMonday, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
    }
}
