package com.align.domain.routine.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.align.domain.routine.dto.RoutineResponse;
import com.align.domain.routine.entity.Routine;
import com.align.domain.routine.entity.RoutineRule;
import com.align.domain.routine.service.RoutineService.RuleInput;
import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.entity.ScheduleStatus;
import com.align.domain.schedule.repository.ScheduleRepository;
import com.align.domain.schedule.service.ScheduleService;
import com.align.domain.schedule.service.ScheduleService.ScheduleNotFoundException;
import com.align.domain.schedule.service.ScheduleService.ScheduleValidationException;
import com.align.domain.schedule.service.ScheduleService.ScheduleVersionConflictException;
import com.align.domain.tag.service.TagService;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

@Service
public class RoutineOccurrenceService {

    private final RoutineService routines;
    private final ScheduleRepository events;
    private final ScheduleService schedules;
    private final TagService tags;
    private final EntityManager entityManager;

    public RoutineOccurrenceService(RoutineService routines, ScheduleRepository events, ScheduleService schedules,
                                    TagService tags, EntityManager entityManager) {
        this.routines = routines;
        this.events = events;
        this.schedules = schedules;
        this.tags = tags;
        this.entityManager = entityManager;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void ensureRange(long memberId, LocalDate from, LocalDate to) {
        for (Routine routine : routines.findForUpdateBetween(memberId, from, to)) {
            RoutineCalendar calendar = routines.calendarForUpdate(routine);
            Set<LocalDate> existingDates = events.findOccurrencesForUpdateBetween(memberId, routine.getId(), from, to).stream()
                .map(ScheduleEvent::getOriginalPlanDate)
                .collect(Collectors.toSet());
            for (LocalDate date = from; !date.isAfter(to); date = date.plusDays(1)) {
                if (!existingDates.contains(date)) {
                    RoutineRule rule = calendar.occurrenceRule(date);
                    if (rule != null) {
                        events.save(ScheduleEvent.occurrence(memberId, routine.getId(), rule.getId(), rule.getTitle(), date,
                            rule.startsAt(date), rule.endsAt(date), rule.isAutoStart()));
                    }
                }
            }
        }
    }

    @Transactional(readOnly = true)
    public ScheduleEvent findById(long memberId, long id) {
        return events.findByMemberIdAndIdAndRoutineIdIsNotNullAndDeletedAtUtcIsNullAndSuppressedFalse(memberId, id)
            .orElseThrow(ScheduleNotFoundException::new);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ScheduleEvent edit(long memberId, long id, String title, LocalDate planDate, LocalDateTime startsAt, LocalDateTime endsAt,
                              boolean autoStart, boolean reselectAutoStart, long version, List<Long> tagIds) {
        lockRoutineOf(memberId, id);
        ScheduleEvent event = findAtVersionForUpdate(memberId, id, version);
        validateTimes(planDate, startsAt, endsAt, autoStart);
        event.editOccurrence(title, planDate, startsAt, endsAt, autoStart, reselectAutoStart);
        boolean tagsChanged = false;
        if (tagIds != null) {
            tagsChanged = tags.replaceScheduleTags(memberId, id, tagIds);
            event.overrideTags();
        }
        events.flush();
        if (tagsChanged && event.getVersion() == version) {
            entityManager.lock(event, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        }
        return event;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ScheduleEvent changeStatus(long memberId, long id, ScheduleStatus status, long version) {
        lockRoutineOf(memberId, id);
        findAtVersionForUpdate(memberId, id, version);
        return schedules.changeOccurrenceStatus(memberId, id, status, version);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public RoutineResponse applyForward(long memberId, long id, long version, long routineVersion, RuleInput input) {
        Routine routine = lockRoutineOf(memberId, id);
        ScheduleEvent event = findAtVersionForUpdate(memberId, id, version);
        return routines.changeRule(routine, event.getOriginalPlanDate(), routineVersion, input);
    }

    private Routine lockRoutineOf(long memberId, long eventId) {
        long routineId = events.findRoutineIdOfOccurrence(memberId, eventId).orElseThrow(ScheduleNotFoundException::new);
        return routines.findForUpdate(memberId, routineId);
    }

    private ScheduleEvent findAtVersionForUpdate(long memberId, long id, long version) {
        ScheduleEvent event = events.findVisibleOccurrenceForUpdate(memberId, id).orElseThrow(ScheduleNotFoundException::new);
        if (event.getVersion() != version) {
            throw new ScheduleVersionConflictException(event.getVersion());
        }
        return event;
    }

    private static void validateTimes(LocalDate planDate, LocalDateTime startsAt, LocalDateTime endsAt, boolean autoStart) {
        if (startsAt == null) {
            if (endsAt != null || autoStart) {
                throw new ScheduleValidationException("시간 미정 회차는 종료 시각과 자동 시작을 지정할 수 없습니다.");
            }
            return;
        }
        if (!onMinute(startsAt) || (endsAt != null && !onMinute(endsAt))) {
            throw new ScheduleValidationException("시각은 분 단위로 입력하세요.");
        }
        LocalDate nextDay = planDate.plusDays(1);
        if (startsAt.toLocalDate().isBefore(planDate) || startsAt.toLocalDate().isAfter(nextDay)) {
            throw new ScheduleValidationException("시작 시각은 계획 날짜 또는 다음 날이어야 합니다.");
        }
        if (endsAt != null && (!endsAt.isAfter(startsAt) || endsAt.toLocalDate().isAfter(nextDay))) {
            throw new ScheduleValidationException("종료 시각은 시작보다 늦고 계획 날짜 또는 다음 날이어야 합니다.");
        }
    }

    private static boolean onMinute(LocalDateTime time) {
        return time.getSecond() == 0 && time.getNano() == 0;
    }
}
