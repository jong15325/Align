package com.align.domain.calendar.service;

import static com.align.domain.schedule.service.ScheduleService.TIME_ZONE;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.align.domain.calendar.dto.CalendarTodayResponse;
import com.align.domain.calendar.dto.CalendarTodayResponse.ScheduleItem;
import com.align.domain.calendar.dto.CalendarTodayResponse.TaskItem;
import com.align.domain.calendar.dto.CalendarWeekResponse;
import com.align.domain.routine.service.RoutineOccurrenceService;
import com.align.domain.schedule.dto.ScheduleResponse;
import com.align.domain.schedule.dto.ScheduleWeekItem;
import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.entity.ScheduleStatus;
import com.align.domain.schedule.service.ScheduleService;
import com.align.domain.schedule.service.ScheduleDetailsService;
import com.align.domain.schedule.service.ScheduleService.TodaySchedule;
import com.align.domain.task.dto.TaskResponse;
import com.align.domain.task.dto.TaskParentResponse;
import com.align.domain.task.service.TaskService;

@Service
public class CalendarQueryService {

    private static final int WEEK_PREVIEW_LIMIT = 3;
    private static final int DAYS_IN_WEEK = 7;
    private static final LocalDate FIRST_SUPPORTED_DATE = LocalDate.of(1000, 1, 1);
    private static final LocalDate LAST_SUPPORTED_WEEK_START =
        LocalDate.of(9999, 12, 31).minusDays(DAYS_IN_WEEK - 1);

    private static final Comparator<CalendarTodayResponse.Item> TODAY_ORDER =
        Comparator.comparing(CalendarTodayResponse.Item::startsAt)
            .thenComparing(item -> "TASK".equals(item.kind()))
            .thenComparingLong(item -> Long.parseLong(item.id()));

    private static final Comparator<CalendarWeekResponse.Item> WEEK_ORDER =
        Comparator.comparing(CalendarWeekResponse.Item::startsAt)
            .thenComparing(item -> "TASK".equals(item.kind()))
            .thenComparingLong(item -> Long.parseLong(item.id()));

    private final ScheduleService schedules;
    private final TaskService tasks;
    private final RoutineOccurrenceService occurrences;
    private final ScheduleDetailsService details;
    private final Clock clock;

    public CalendarQueryService(ScheduleService schedules, TaskService tasks, RoutineOccurrenceService occurrences,
                                Clock clock, ScheduleDetailsService details) {
        this.schedules = schedules;
        this.tasks = tasks;
        this.occurrences = occurrences;
        this.clock = clock;
        this.details = details;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CalendarTodayResponse findToday(long memberId, LocalDate planDate) {
        Instant now = clock.instant();
        LocalDate startDate = planDate.equals(LocalDate.ofInstant(now, TIME_ZONE)) ? planDate.minusDays(1) : planDate;
        occurrences.ensureRange(memberId, startDate, planDate);
        TodaySchedule scheduleDay = schedules.findToday(memberId, planDate, now);
        LocalDateTime nowLocal = LocalDateTime.ofInstant(scheduleDay.serverNow(), TIME_ZONE);
        boolean isToday = planDate.equals(nowLocal.toLocalDate());
        List<TaskResponse> candidates = tasks.findIndependentOnPlanDates(memberId, startDate, planDate);
        List<TaskResponse> dayTasks = candidates.stream().filter(task -> planDate.equals(task.planDate())).toList();
        List<TaskResponse> timed = dayTasks.stream().filter(task -> task.startsAt() != null).toList();
        Map<Long, ScheduleResponse> scheduleDetails = details.describeAll(memberId, Stream.concat(scheduleDay.items().stream(),
            Stream.of(scheduleDay.now(), scheduleDay.next()).filter(Objects::nonNull)).distinct().toList());
        List<ScheduleEvent> timeline = scheduleDay.items().stream().filter(event -> event.getStartsAt() != null).toList();
        List<CalendarTodayResponse.Item> untimed = Stream.<CalendarTodayResponse.Item>concat(
                scheduleDay.items().stream().filter(event -> event.getStartsAt() == null)
                    .map(event -> scheduledItem(event, scheduleDetails)),
                dayTasks.stream().filter(task -> task.startsAt() == null).map(TaskItem::new))
            .toList();
        List<TaskResponse> remaining = timed.stream()
            .filter(task -> task.completedAt() == null
                && !Objects.requireNonNullElse(task.endsAt(), task.startsAt()).isAfter(nowLocal))
            .toList();

        return new CalendarTodayResponse(
            planDate, TIME_ZONE.getId(), scheduleDay.serverNow(),
            mergeTimed(timeline, timed, scheduleDetails),
            untimed,
            mergeTimed(scheduleDay.remaining(), remaining, scheduleDetails),
            scheduleDay.now() == null ? null : scheduleDetails.get(scheduleDay.now().getId()),
            isToday ? findNext(scheduleDay.next(), candidates, nowLocal, scheduleDetails) : null
        );
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public List<TaskParentResponse> findLinkCandidates(long memberId, LocalDate planDate) {
        occurrences.ensureRange(memberId, planDate, planDate);
        return schedules.findLinkableOn(memberId, planDate).stream().map(TaskParentResponse::from).toList();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public CalendarWeekResponse findWeek(long memberId, LocalDate startDate) {
        if (startDate == null || startDate.isBefore(FIRST_SUPPORTED_DATE) || startDate.isAfter(LAST_SUPPORTED_WEEK_START)) {
            throw new InvalidWeekException("조회할 7일이 지원 날짜 범위에 있어야 합니다.");
        }
        if (startDate.getDayOfWeek() != DayOfWeek.MONDAY) {
            throw new InvalidWeekException("주 시작 날짜는 월요일이어야 합니다.");
        }
        LocalDate endDate = startDate.plusDays(DAYS_IN_WEEK - 1);
        occurrences.ensureRange(memberId, startDate, endDate);
        LocalDate today = LocalDate.now(clock.withZone(TIME_ZONE));
        Map<LocalDate, List<CalendarWeekResponse.Item>> itemsByPlanDate = Stream.concat(
            schedules.findWeekItems(memberId, startDate, endDate).stream().map(CalendarQueryService::scheduleWeekItem),
            tasks.findIndependentOnPlanDates(memberId, startDate, endDate).stream().map(CalendarQueryService::taskWeekItem)
        ).collect(Collectors.groupingBy(CalendarWeekResponse.Item::planDate));

        List<CalendarWeekResponse.Day> days = startDate.datesUntil(endDate.plusDays(1))
            .map(date -> summarize(date, itemsByPlanDate.getOrDefault(date, List.of())))
            .toList();
        return new CalendarWeekResponse(startDate, endDate, today, days);
    }

    private static CalendarTodayResponse.Item findNext(ScheduleEvent schedule, List<TaskResponse> candidates,
                                                       LocalDateTime nowLocal, Map<Long, ScheduleResponse> details) {
        LocalDate today = nowLocal.toLocalDate();
        Stream<CalendarTodayResponse.Item> nextTasks = candidates.stream()
            .filter(task -> task.completedAt() == null && task.startsAt() != null
                && task.startsAt().isAfter(nowLocal)
                && (task.planDate().equals(today) || task.startsAt().toLocalDate().equals(today)))
            .map(TaskItem::new);
        return Stream.concat(Stream.ofNullable(schedule).map(event -> scheduledItem(event, details)), nextTasks)
            .min(TODAY_ORDER)
            .orElse(null);
    }

    private static List<CalendarTodayResponse.Item> mergeTimed(List<ScheduleEvent> scheduleEvents,
                                                              List<TaskResponse> timedTasks,
                                                              Map<Long, ScheduleResponse> details) {
        return Stream.<CalendarTodayResponse.Item>concat(
                scheduleEvents.stream().map(event -> scheduledItem(event, details)),
                timedTasks.stream().map(TaskItem::new))
            .sorted(TODAY_ORDER)
            .toList();
    }

    private static ScheduleItem scheduledItem(ScheduleEvent event, Map<Long, ScheduleResponse> details) {
        return new ScheduleItem(details.get(event.getId()));
    }

    private static CalendarWeekResponse.Item scheduleWeekItem(ScheduleWeekItem schedule) {
        return new CalendarWeekResponse.Item(
            schedule.routineId() == null ? "SCHEDULE" : "ROUTINE_OCCURRENCE",
            schedule.id().toString(), schedule.title(), schedule.planDate(), schedule.startsAt(),
            schedule.endsAt(), schedule.completedAtUtc() == null ? null : schedule.completedAtUtc().toInstant(ZoneOffset.UTC),
            schedule.status()
        );
    }

    private static CalendarWeekResponse.Item taskWeekItem(TaskResponse task) {
        return new CalendarWeekResponse.Item(
            task.kind(), task.id(), task.title(), task.planDate(), task.startsAt(), task.endsAt(), task.completedAt(),
            task.completedAt() == null ? ScheduleStatus.SCHEDULED : ScheduleStatus.COMPLETED
        );
    }

    private static CalendarWeekResponse.Day summarize(LocalDate date, List<CalendarWeekResponse.Item> items) {
        List<CalendarWeekResponse.Item> timeline = items.stream().filter(item -> item.startsAt() != null).toList();
        List<CalendarWeekResponse.Item> preview = timeline.stream().sorted(WEEK_ORDER).limit(WEEK_PREVIEW_LIMIT).toList();
        return new CalendarWeekResponse.Day(date, timeline.size(), items.size() - timeline.size(), preview,
            timeline.size() - preview.size());
    }

    public static class InvalidWeekException extends RuntimeException {
        public InvalidWeekException(String message) {
            super(message);
        }
    }
}
