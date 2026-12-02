package com.align.domain.routine.service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.align.domain.routine.dto.RoutineResponse;
import com.align.domain.routine.entity.Routine;
import com.align.domain.routine.entity.RoutinePause;
import com.align.domain.routine.entity.RoutineRule;
import com.align.domain.routine.entity.RoutineRule.TimeOnPlanDate;
import com.align.domain.routine.entity.RoutineRule.Weekday;
import com.align.domain.routine.repository.RoutinePauseRepository;
import com.align.domain.routine.repository.RoutineRepository;
import com.align.domain.routine.repository.RoutineRuleRepository;
import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.repository.ScheduleRepository;
import com.align.domain.schedule.service.ScheduleService;
import com.align.domain.tag.dto.TagResponse;
import com.align.domain.tag.service.TagService;
import com.align.domain.task.service.TaskLinkService;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

@Service
public class RoutineService {

    private final RoutineRepository routines;
    private final RoutineRuleRepository rules;
    private final RoutinePauseRepository pauses;
    private final ScheduleRepository events;
    private final EntityManager entityManager;
    private final Clock clock;
    private final TagService tags;
    private final TaskLinkService taskLinks;

    public RoutineService(RoutineRepository routines, RoutineRuleRepository rules, RoutinePauseRepository pauses,
                          ScheduleRepository events, EntityManager entityManager, Clock clock, TagService tags,
                          TaskLinkService taskLinks) {
        this.routines = routines;
        this.rules = rules;
        this.pauses = pauses;
        this.events = events;
        this.entityManager = entityManager;
        this.clock = clock;
        this.tags = tags;
        this.taskLinks = taskLinks;
    }

    @Transactional(readOnly = true)
    public List<RoutineResponse> findAll(long memberId, Long tagId) {
        List<Routine> all = routines.findByMemberIdAndDeletedAtUtcIsNullOrderByIdAsc(memberId);
        List<RoutineRule> currentRules = rules.findCurrentRules(memberId);
        Map<Long, List<RoutineRule>> rulesByRoutine = currentRules.stream()
            .collect(Collectors.groupingBy(RoutineRule::getRoutineId));
        List<Long> ruleIds = currentRules.stream().map(RoutineRule::getId).toList();
        Map<Long, List<TagResponse>> tagsByRule = tags.findRoutineRuleTags(memberId, ruleIds);
        LocalDate today = today();
        Map<Long, List<RoutinePause>> pausesByRoutine = pauses.findRecentAndUpcomingPauses(memberId, today).stream()
            .collect(Collectors.groupingBy(RoutinePause::getRoutineId));
        return all.stream()
            .map(routine -> new RoutineCalendar(routine, rulesByRoutine.get(routine.getId()),
                pausesByRoutine.getOrDefault(routine.getId(), List.of())))
            .map(calendar -> {
                RoutineRule rule = displayedRule(calendar, today);
                return RoutineResponse.from(calendar.routine(), rule, calendar.nextPause(today),
                    tagsByRule.getOrDefault(rule.getId(), List.of()));
            })
            .filter(routine -> tagId == null || routine.rule().tags().stream().anyMatch(tag -> tag.id().equals(tagId.toString())))
            .toList();
    }

    @Transactional(readOnly = true)
    public RoutineResponse findById(long memberId, long id, LocalDate planDate) {
        Routine routine = routines.findByMemberIdAndId(memberId, id).orElseThrow(RoutineNotFoundException::new);
        List<RoutineRule> currentRules = rules.findByMemberIdAndRoutineIdAndSupersededAtUtcIsNullOrderByEffectiveFromDescIdDesc(memberId, id);
        LocalDate today = today();
        return response(new RoutineCalendar(routine, currentRules, pauses.findByMemberIdAndRoutineId(memberId, id)),
            planDate == null ? today : planDate, today);
    }

    @Transactional
    public RoutineResponse create(long memberId, LocalDate startsOn, RuleInput input) {
        Routine routine = routines.save(new Routine(memberId, startsOn));
        RoutineRule rule = rules.save(toRule(routine, startsOn, input));
        if (input.tagIds() != null) {
            tags.replaceRoutineRuleTags(routine.getMemberId(), rule.getId(), input.tagIds());
        }
        return RoutineResponse.from(routine, rule, null, ruleTags(rule));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RoutineResponse changeRule(long memberId, long id, LocalDate effectiveFrom, long version, RuleInput input) {
        return changeRule(findForUpdate(memberId, id), effectiveFrom, version, input);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RoutineResponse pause(long memberId, long id, LocalDate effectiveDate, long version) {
        Routine routine = findForUpdate(memberId, id);
        validateChange(routine, effectiveDate, version);
        RoutineCalendar calendar = calendarForUpdate(routine);
        if (calendar.nextPause(effectiveDate) != null) {
            throw new RoutineValidationException("이미 지정한 일시정지 기간과 겹칩니다.");
        }

        pauses.save(new RoutinePause(memberId, id, effectiveDate));
        calendar = calendarForUpdate(routine);
        reconcile(calendar, effectiveDate);
        bumpVersion(routine);
        return responseToday(calendar);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RoutineResponse resume(long memberId, long id, LocalDate effectiveDate, long version) {
        Routine routine = findForUpdate(memberId, id);
        validateChange(routine, effectiveDate, version);
        RoutineCalendar calendar = calendarForUpdate(routine);
        RoutinePause pause = calendar.openPause();
        if (pause == null) {
            throw new RoutineValidationException("일시정지된 루틴만 재개할 수 있습니다.");
        }
        if (effectiveDate.isBefore(pause.getPausedFrom())) {
            throw new RoutineValidationException("재개 날짜는 일시정지 시작 날짜와 같거나 그 이후여야 합니다.");
        }

        pause.resumeOn(effectiveDate);
        reconcile(calendar, effectiveDate);
        bumpVersion(routine);
        return responseToday(calendar);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RoutineResponse end(long memberId, long id, LocalDate effectiveDate, long version) {
        Routine routine = findForUpdate(memberId, id);
        validateChange(routine, effectiveDate, version);
        routine.endBefore(effectiveDate);
        RoutineCalendar calendar = calendarForUpdate(routine);
        reconcile(calendar, effectiveDate);
        routines.flush();
        return responseToday(calendar);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void delete(long memberId, long id, long version) {
        Routine routine = findForUpdate(memberId, id);
        validateVersion(routine, version);
        if (routine.isDeleted()) {
            throw new RoutineNotFoundException();
        }
        Instant now = clock.instant();
        LocalDate today = LocalDate.ofInstant(now, ScheduleService.TIME_ZONE);
        LocalDate endsBefore = routine.getEndsBefore();
        if (endsBefore == null || endsBefore.isAfter(today)) {
            throw new RoutineValidationException("종료가 적용된 루틴만 삭제할 수 있습니다.");
        }
        routine.delete(LocalDateTime.ofInstant(now, ZoneOffset.UTC).truncatedTo(ChronoUnit.MICROS));
    }

    Routine findForUpdate(long memberId, long id) {
        return routines.findForUpdate(memberId, id).orElseThrow(RoutineNotFoundException::new);
    }

    List<Routine> findForUpdateBetween(long memberId, LocalDate from, LocalDate to) {
        return routines.findIdsIntersecting(memberId, from, to).stream().map(id -> findForUpdate(memberId, id)).toList();
    }

    RoutineCalendar calendarForUpdate(Routine routine) {
        return new RoutineCalendar(routine, rules.findCurrentRulesForUpdate(routine.getMemberId(), routine.getId()),
            pauses.findPausesForUpdate(routine.getMemberId(), routine.getId()));
    }

    RoutineResponse changeRule(Routine routine, LocalDate effectiveFrom, long version, RuleInput input) {
        validateChange(routine, effectiveFrom, version);
        RoutineCalendar calendar = calendarForUpdate(routine);
        RoutineRule previous = calendar.ruleFor(effectiveFrom);
        RoutineRule revision = toRule(routine, effectiveFrom, input);
        LocalDateTime nowUtc = LocalDateTime.ofInstant(clock.instant(), ZoneOffset.UTC).truncatedTo(ChronoUnit.MICROS);
        calendar.newestRulesFirst().stream()
            .filter(rule -> !rule.getEffectiveFrom().isBefore(effectiveFrom))
            .forEach(rule -> rule.supersede(nowUtc));
        rules.saveAndFlush(revision);
        if (input.tagIds() == null) {
            tags.copyRoutineRuleTags(routine.getMemberId(), previous.getId(), revision.getId());
        } else {
            tags.replaceRoutineRuleTags(routine.getMemberId(), revision.getId(), input.tagIds());
        }

        calendar = calendarForUpdate(routine);
        reconcile(calendar, effectiveFrom, true);
        bumpVersion(routine);
        return RoutineResponse.from(routine, revision, calendar.nextPause(today()), ruleTags(revision));
    }

    private void reconcile(RoutineCalendar calendar, LocalDate effectiveDate) {
        reconcile(calendar, effectiveDate, false);
    }

    private void reconcile(RoutineCalendar calendar, LocalDate effectiveDate, boolean ruleChanged) {
        List<ScheduleEvent> excluded = new ArrayList<>();
        for (ScheduleEvent event : events.findOccurrencesForUpdateFrom(calendar.routine().getMemberId(), calendar.routine().getId(), effectiveDate)) {
            if (!event.followsRoutineRule()) {
                if (ruleChanged && event.inheritsUpdatedRoutineTags()) {
                    event.inheritRoutineTagsFrom(calendar.ruleFor(event.getOriginalPlanDate()).getId());
                }
                continue;
            }
            LocalDate originalDate = event.getOriginalPlanDate();
            RoutineRule rule = calendar.occurrenceRule(originalDate);
            if (rule == null) {
                if (!event.isSuppressed()) excluded.add(event);
            } else {
                event.applyRoutineRule(rule.getId(), rule.getTitle(), rule.startsAt(originalDate),
                    rule.endsAt(originalDate), rule.isAutoStart());
            }
        }
        if (!excluded.isEmpty()) {
            taskLinks.detachParents(calendar.routine().getMemberId(), excluded);
            excluded.forEach(ScheduleEvent::suppressOccurrence);
        }
    }

    private void bumpVersion(Routine routine) {
        entityManager.lock(routine, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
    }

    private void validateChange(Routine routine, LocalDate date, long version) {
        validateVersion(routine, version);
        if (routine.getEndsBefore() != null) {
            throw new RoutineValidationException("종료한 루틴은 변경할 수 없습니다.");
        }
        if (date.isBefore(today())) {
            throw new RoutineValidationException("적용 날짜는 오늘 또는 이후여야 합니다.");
        }
        if (date.isBefore(routine.getStartsOn())) {
            throw new RoutineValidationException("적용 날짜는 루틴 시작 날짜와 같거나 그 이후여야 합니다.");
        }
    }

    private static void validateVersion(Routine routine, long version) {
        if (routine.getVersion() != version) {
            throw new RoutineVersionConflictException(routine.getVersion());
        }
    }

    private LocalDate today() {
        return LocalDate.now(clock.withZone(ScheduleService.TIME_ZONE));
    }

    private RoutineResponse responseToday(RoutineCalendar calendar) {
        LocalDate today = today();
        return response(calendar, today, today);
    }

    private RoutineResponse response(RoutineCalendar calendar, LocalDate date, LocalDate today) {
        RoutineRule rule = displayedRule(calendar, date);
        return RoutineResponse.from(calendar.routine(), rule, calendar.nextPause(today), ruleTags(rule));
    }

    private List<TagResponse> ruleTags(RoutineRule rule) {
        return tags.findRoutineRuleTags(rule.getMemberId(), List.of(rule.getId())).getOrDefault(rule.getId(), List.of());
    }

    private static RoutineRule displayedRule(RoutineCalendar calendar, LocalDate date) {
        Routine routine = calendar.routine();
        if (routine.getEndsBefore() != null && !date.isBefore(routine.getEndsBefore())) {
            date = routine.getEndsBefore().minusDays(1);
        }
        if (date.isBefore(routine.getStartsOn())) {
            date = routine.getStartsOn();
        }
        return calendar.ruleFor(date);
    }

    private static RoutineRule toRule(Routine routine, LocalDate effectiveFrom, RuleInput input) {
        String title = input.title() == null ? "" : input.title().strip();
        if (title.isEmpty() || title.codePointCount(0, title.length()) > 200) {
            throw new RoutineValidationException("루틴 제목은 1자 이상 200자 이하여야 합니다.");
        }
        List<Weekday> weekdays = input.weekdays();
        if (weekdays == null || weekdays.isEmpty() || weekdays.stream().anyMatch(day -> day == null)
                || EnumSet.copyOf(weekdays).size() != weekdays.size()) {
            throw new RoutineValidationException("반복할 요일을 중복 없이 선택하세요.");
        }
        TimeOnPlanDate start = input.start();
        TimeOnPlanDate end = input.end();
        validateRuleTime(start);
        validateRuleTime(end);
        if (start == null && (end != null || input.autoStart())) {
            throw new RoutineValidationException("시간 미정 루틴은 종료 시각과 자동 시작을 지정할 수 없습니다.");
        }
        if (end != null && (end.dayOffset() < start.dayOffset()
                || (end.dayOffset() == start.dayOffset() && !end.time().isAfter(start.time())))) {
            throw new RoutineValidationException("종료 시각은 시작 시각보다 늦어야 합니다.");
        }
        int weekdaysMask = weekdays.stream().mapToInt(Weekday::mask).reduce(0, (left, right) -> left | right);
        return new RoutineRule(routine.getMemberId(), routine.getId(), effectiveFrom, title, weekdaysMask, start, end, input.autoStart());
    }

    private static void validateRuleTime(TimeOnPlanDate value) {
        if (value != null && (value.time() == null || value.time().getSecond() != 0 || value.time().getNano() != 0
                || value.dayOffset() < 0 || value.dayOffset() > 1)) {
            throw new RoutineValidationException("시각은 당일 또는 다음 날의 시와 분으로 지정하세요.");
        }
    }

    public record RuleInput(String title, List<Weekday> weekdays, TimeOnPlanDate start, TimeOnPlanDate end,
                            boolean autoStart, List<Long> tagIds) {
        public RuleInput(String title, List<Weekday> weekdays, TimeOnPlanDate start, TimeOnPlanDate end,
                         boolean autoStart) {
            this(title, weekdays, start, end, autoStart, null);
        }
    }

    public static class RoutineNotFoundException extends RuntimeException {
    }

    public static class RoutineValidationException extends RuntimeException {
        public RoutineValidationException(String message) {
            super(message);
        }
    }

    public static class RoutineVersionConflictException extends RuntimeException {
        private final long currentVersion;

        public RoutineVersionConflictException(long currentVersion) {
            this.currentVersion = currentVersion;
        }

        public long getCurrentVersion() {
            return currentVersion;
        }
    }
}
