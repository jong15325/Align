package com.align.domain.calendar.service;

import static com.align.support.PlannerMemberTestConfiguration.MEMBER_ID;
import static com.align.domain.schedule.entity.ScheduleStatus.COMPLETED;
import static com.align.domain.schedule.entity.ScheduleStatus.IN_PROGRESS;
import static com.align.domain.schedule.entity.ScheduleStatus.SCHEDULED;
import static com.align.domain.task.entity.TaskPlacementMode.DATE_ONLY;
import static com.align.domain.task.entity.TaskPlacementMode.TIMED;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.groups.Tuple.tuple;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import com.align.domain.calendar.dto.CalendarTodayResponse;
import com.align.domain.calendar.dto.CalendarWeekResponse;
import com.align.domain.routine.service.RoutineOccurrenceService;
import com.align.domain.schedule.dto.ScheduleResponse;
import com.align.domain.schedule.dto.ScheduleWeekItem;
import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.service.ScheduleService;
import com.align.domain.schedule.service.ScheduleDetailsService;
import com.align.domain.schedule.service.ScheduleService.TodaySchedule;
import com.align.domain.task.dto.TaskResponse;
import com.align.domain.task.service.TaskService;
import com.align.domain.task.service.TaskLinkService;
import com.align.domain.tag.service.TagService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;

@ExtendWith(MockitoExtension.class)
class CalendarQueryServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-31T16:30:00Z");
    private static final LocalDate SEOUL_TODAY = LocalDate.of(2027, 1, 1);
    private static final LocalDate YESTERDAY = SEOUL_TODAY.minusDays(1);

    @Mock
    private ScheduleService schedules;

    @Mock
    private TaskService tasks;

    @Mock
    private RoutineOccurrenceService occurrences;

    @Mock
    private TagService tags;

    @Mock
    private TaskLinkService taskLinks;

    @Test
    void weekGroupsByPlanDateAndSummarizesExactCountsAcrossTheYearBoundary() {
        LocalDate monday = LocalDate.of(2026, 12, 28);
        LocalDate sunday = monday.plusDays(6);
        LocalDateTime sameStart = SEOUL_TODAY.atTime(9, 0);
        LocalDateTime nextMondayStart = sunday.plusDays(1).atTime(1, 30);
        when(schedules.findWeekItems(MEMBER_ID, monday, sunday)).thenReturn(List.of(
            new ScheduleWeekItem(11L, 1L, "같은 시각 루틴 11", SEOUL_TODAY, sameStart, null, null, SCHEDULED),
            new ScheduleWeekItem(2L, null, "같은 시각 일정 2", SEOUL_TODAY, sameStart, null, null, SCHEDULED),
            new ScheduleWeekItem(3L, 1L, "다음 날 시작", sunday, nextMondayStart, null, null, SCHEDULED),
            new ScheduleWeekItem(4L, 2L, "시간 미정 루틴", sunday, null, null, null, COMPLETED)
        ));
        when(tasks.findIndependentOnPlanDates(MEMBER_ID, monday, sunday)).thenReturn(List.of(
            task("1", SEOUL_TODAY, null, null),
            task("11", SEOUL_TODAY, sameStart, null),
            task("2", SEOUL_TODAY, sameStart, sameStart.plusHours(1), NOW),
            task("3", sunday, null, null)
        ));

        CalendarWeekResponse week = service().findWeek(MEMBER_ID, monday);
        verify(occurrences).ensureRange(MEMBER_ID, monday, sunday);

        assertThat(week.startDate()).isEqualTo(monday);
        assertThat(week.endDate()).isEqualTo(sunday);
        assertThat(week.today()).isEqualTo(SEOUL_TODAY);
        assertThat(week.days()).extracting(CalendarWeekResponse.Day::planDate)
            .containsExactlyElementsOf(monday.datesUntil(sunday.plusDays(1)).toList());
        assertThat(week.days().getFirst()).isEqualTo(new CalendarWeekResponse.Day(monday, 0, 0, List.of(), 0));

        CalendarWeekResponse.Day friday = week.days().get(4);
        assertThat(friday.timelineCount()).isEqualTo(4);
        assertThat(friday.untimedCount()).isEqualTo(1);
        assertThat(friday.additionalCount()).isEqualTo(1);
        assertThat(friday.items()).extracting(
            CalendarWeekResponse.Item::kind, CalendarWeekResponse.Item::id, CalendarWeekResponse.Item::status)
            .containsExactly(tuple("SCHEDULE", "2", SCHEDULED), tuple("ROUTINE_OCCURRENCE", "11", SCHEDULED),
                tuple("TASK", "2", COMPLETED));
        assertThat(friday.items().getLast().completedAt()).isEqualTo(NOW);
        assertThat(friday.items().getLast().endsAt()).isEqualTo(sameStart.plusHours(1));

        CalendarWeekResponse.Day lastDay = week.days().getLast();
        assertThat(lastDay.timelineCount()).isEqualTo(1);
        assertThat(lastDay.untimedCount()).isEqualTo(2);
        assertThat(lastDay.additionalCount()).isZero();
        assertThat(lastDay.items()).singleElement().satisfies(item -> {
            assertThat(item.planDate()).isEqualTo(sunday);
            assertThat(item.startsAt()).isEqualTo(nextMondayStart);
            assertThat(item.kind()).isEqualTo("ROUTINE_OCCURRENCE");
        });
    }

    @Test
    void todayUsesTheOriginalPayloadsAndSelectsTheEarliestUnfinishedTimedItem() {
        LocalDateTime nowLocal = SEOUL_TODAY.atTime(1, 30);
        ScheduleEvent remainingSchedule = schedule(2L, SEOUL_TODAY, nowLocal);
        ScheduleEvent remainingRoutine = schedule(4L, SEOUL_TODAY, nowLocal);
        ReflectionTestUtils.setField(remainingRoutine, "routineId", 7L);
        ScheduleEvent nextSchedule = schedule(3L, SEOUL_TODAY, nowLocal.plusMinutes(15));
        ScheduleEvent nowSchedule = schedule(5L, YESTERDAY, YESTERDAY.atTime(23, 30));
        nowSchedule.changeStatus(IN_PROGRESS, LocalDateTime.ofInstant(NOW.minusSeconds(60), ZoneOffset.UTC), false);
        TaskResponse completed = task("1", SEOUL_TODAY, nowLocal.minusMinutes(10), NOW);
        TaskResponse remainingTask = task("2", SEOUL_TODAY, nowLocal, null);
        TaskResponse untimed = task("3", SEOUL_TODAY, null, null);
        TaskResponse upcoming = task("4", SEOUL_TODAY, nowLocal.plusMinutes(20), null);
        TaskResponse previousPlanUpcoming = task("5", YESTERDAY, nowLocal.plusMinutes(10), null);
        TaskResponse previousPlanCompleted = task("6", YESTERDAY, nowLocal.plusMinutes(5), NOW);
        when(schedules.findToday(MEMBER_ID, SEOUL_TODAY, NOW)).thenReturn(new TodaySchedule(
            SEOUL_TODAY, NOW, List.of(remainingSchedule, nextSchedule, remainingRoutine), List.of(remainingSchedule),
            nowSchedule, nextSchedule
        ));
        when(tasks.findIndependentOnPlanDates(MEMBER_ID, YESTERDAY, SEOUL_TODAY)).thenReturn(
            List.of(completed, remainingTask, untimed, upcoming, previousPlanUpcoming, previousPlanCompleted)
        );

        CalendarTodayResponse today = service().findToday(MEMBER_ID, SEOUL_TODAY);
        verify(occurrences).ensureRange(MEMBER_ID, YESTERDAY, SEOUL_TODAY);

        assertThat(today.timeline()).extracting(CalendarTodayResponse.Item::kind, CalendarTodayResponse.Item::id)
            .containsExactly(tuple("TASK", "1"), tuple("SCHEDULE", "2"), tuple("ROUTINE_OCCURRENCE", "4"),
                tuple("TASK", "2"), tuple("SCHEDULE", "3"), tuple("TASK", "4"));
        assertThat(today.remaining()).extracting(CalendarTodayResponse.Item::kind, CalendarTodayResponse.Item::id)
            .containsExactly(tuple("SCHEDULE", "2"), tuple("TASK", "2"));

        JsonMapper mapper = JsonMapper.builder().addModule(new JavaTimeModule())
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS).build();
        JsonNode response = mapper.valueToTree(today);
        assertThat(response.path("planDate").asText()).isEqualTo(SEOUL_TODAY.toString());
        assertThat(response.path("timeZone").asText()).isEqualTo("Asia/Seoul");
        assertThat(response.path("serverNow").asText()).isEqualTo(NOW.toString());
        assertThat(response.path("timeline").get(1)).isEqualTo(mapper.<JsonNode>valueToTree(ScheduleResponse.from(remainingSchedule)));
        assertThat(response.path("remaining").get(1)).isEqualTo(mapper.<JsonNode>valueToTree(remainingTask));
        assertThat(response.path("untimed").get(0)).isEqualTo(mapper.<JsonNode>valueToTree(untimed));
        assertThat(response.path("now")).isEqualTo(mapper.<JsonNode>valueToTree(ScheduleResponse.from(nowSchedule)));
        assertThat(response.path("next")).isEqualTo(mapper.<JsonNode>valueToTree(previousPlanUpcoming));
    }

    @Test
    void timedTasksWithAnEndBecomeRemainingAtTheirActualEnd() {
        LocalDateTime nowLocal = SEOUL_TODAY.atTime(1, 30);
        TaskResponse ongoing = task("1", SEOUL_TODAY, nowLocal.minusMinutes(30), nowLocal.plusMinutes(1), null);
        TaskResponse ended = task("2", SEOUL_TODAY, nowLocal.minusMinutes(20), nowLocal, null);
        TaskResponse completed = task("3", SEOUL_TODAY, nowLocal.minusMinutes(10), nowLocal, NOW);
        TaskResponse startOnly = task("4", SEOUL_TODAY, nowLocal, null);
        when(schedules.findToday(MEMBER_ID, SEOUL_TODAY, NOW))
            .thenReturn(new TodaySchedule(SEOUL_TODAY, NOW, List.of(), List.of(), null, null));
        when(tasks.findIndependentOnPlanDates(MEMBER_ID, YESTERDAY, SEOUL_TODAY))
            .thenReturn(List.of(ongoing, ended, completed, startOnly));

        CalendarTodayResponse response = service().findToday(MEMBER_ID, SEOUL_TODAY);

        assertThat(response.timeline()).containsExactly(new CalendarTodayResponse.TaskItem(ongoing),
            new CalendarTodayResponse.TaskItem(ended), new CalendarTodayResponse.TaskItem(completed),
            new CalendarTodayResponse.TaskItem(startOnly));
        assertThat(response.remaining()).containsExactly(new CalendarTodayResponse.TaskItem(ended),
            new CalendarTodayResponse.TaskItem(startOnly));
    }

    @Test
    void anotherPlanDateKeepsTheTimedTaskAndOmitsTodaySummary() {
        TaskResponse carryover = task("1", YESTERDAY, SEOUL_TODAY.atTime(2, 0), null);
        ScheduleEvent untimedRoutine = schedule(4L, YESTERDAY, null);
        ReflectionTestUtils.setField(untimedRoutine, "routineId", 2L);
        ReflectionTestUtils.setField(untimedRoutine, "originalPlanDate", YESTERDAY);
        untimedRoutine.changeStatus(COMPLETED, LocalDateTime.ofInstant(NOW, ZoneOffset.UTC), false);
        when(schedules.findToday(MEMBER_ID, YESTERDAY, NOW))
            .thenReturn(new TodaySchedule(YESTERDAY, NOW, List.of(untimedRoutine), List.of(), null, null));
        when(tasks.findIndependentOnPlanDates(MEMBER_ID, YESTERDAY, YESTERDAY)).thenReturn(List.of(carryover));

        CalendarTodayResponse response = service().findToday(MEMBER_ID, YESTERDAY);

        assertThat(response.timeline()).containsExactly(new CalendarTodayResponse.TaskItem(carryover));
        assertThat(response.untimed()).containsExactly(
            new CalendarTodayResponse.ScheduleItem(ScheduleResponse.from(untimedRoutine)));
        assertThat(response.remaining()).isEmpty();
        assertThat(response.now()).isNull();
        assertThat(response.next()).isNull();
    }

    private CalendarQueryService service() {
        return new CalendarQueryService(schedules, tasks, occurrences, Clock.fixed(NOW, ZoneOffset.UTC),
            new ScheduleDetailsService(tags, taskLinks));
    }

    private static ScheduleEvent schedule(long id, LocalDate planDate, LocalDateTime startsAt) {
        ScheduleEvent event = new ScheduleEvent(MEMBER_ID, "일정 " + id, planDate, startsAt, null, false);
        ReflectionTestUtils.setField(event, "id", id);
        return event;
    }

    private static TaskResponse task(String id, LocalDate planDate, LocalDateTime startsAt, Instant completedAt) {
        return task(id, planDate, startsAt, null, completedAt);
    }

    private static TaskResponse task(String id, LocalDate planDate, LocalDateTime startsAt, LocalDateTime endsAt,
                                     Instant completedAt) {
        return new TaskResponse("TASK", id, "할 일 " + id, startsAt == null ? DATE_ONLY : TIMED,
            planDate, startsAt, endsAt, completedAt, planDate, List.of(), List.of(), 0);
    }
}
