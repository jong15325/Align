package com.align.domain.schedule.service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.align.domain.schedule.dto.ScheduleWeekItem;
import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.entity.ScheduleStatus;
import com.align.domain.schedule.repository.ScheduleRepository;
import com.align.domain.schedule.repository.ScheduleSummaryRepository;
import com.align.domain.tag.service.TagService;
import com.align.domain.task.service.TaskLinkService;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

@Service
public class ScheduleService {

    public static final ZoneId TIME_ZONE = ZoneId.of("Asia/Seoul");

    private final ScheduleRepository repository;
    private final ScheduleSummaryRepository summaries;
    private final Clock clock;
    private final TaskLinkService taskLinks;
    private final TagService tags;
    private final EntityManager entityManager;

    public ScheduleService(ScheduleRepository repository, ScheduleSummaryRepository summaries, Clock clock,
                           TaskLinkService taskLinks, TagService tags, EntityManager entityManager) {
        this.repository = repository;
        this.summaries = summaries;
        this.clock = clock;
        this.taskLinks = taskLinks;
        this.tags = tags;
        this.entityManager = entityManager;
    }

    @Transactional(readOnly = true)
    public List<ScheduleEvent> findByDate(LocalDate date) {
        return repository.findOnActualDate(date.atStartOfDay(), date.atTime(23, 59));
    }

    @Transactional(readOnly = true)
    public TodaySchedule findToday(LocalDate planDate, Instant asOf) {
        Instant now = asOf.truncatedTo(ChronoUnit.MICROS);
        LocalDateTime nowLocal = LocalDateTime.ofInstant(now, TIME_ZONE);
        List<ScheduleEvent> items = repository.findOnPlanDate(planDate);
        List<ScheduleEvent> remaining = items.stream().filter(event -> isRemaining(event, nowLocal)).toList();
        if (planDate.equals(nowLocal.toLocalDate())) {
            return new TodaySchedule(planDate, now, items, remaining, summaries.findNow(),
                summaries.findNext(planDate, nowLocal));
        }
        return new TodaySchedule(planDate, now, items, remaining, null, null);
    }

    @Transactional(readOnly = true)
    public List<ScheduleWeekItem> findWeekItems(LocalDate from, LocalDate to) {
        return summaries.findWeekItems(from, to);
    }

    @Transactional(readOnly = true)
    public List<ScheduleEvent> findLinkableOn(LocalDate date) {
        return repository.findOnPlanDate(date).stream().filter(ScheduleEvent::isLinkable).toList();
    }

    @Transactional(readOnly = true)
    public ScheduleEvent findById(long id) {
        return repository.findByIdAndRoutineIdIsNullAndDeletedAtUtcIsNullAndSuppressedFalse(id)
            .orElseThrow(ScheduleNotFoundException::new);
    }

    @Transactional
    public ScheduleEvent create(String title, LocalDate planDate, LocalDateTime startsAt, LocalDateTime endsAt,
                                boolean autoStart, List<Long> tagIds) {
        LocalDate effectivePlanDate = planDate == null ? startsAt.toLocalDate() : planDate;
        validateTimes(effectivePlanDate, startsAt, endsAt);
        ScheduleEvent event = repository.saveAndFlush(new ScheduleEvent(title, effectivePlanDate, startsAt, endsAt, autoStart));
        if (tagIds != null) tags.replaceScheduleTags(event.getId(), tagIds);
        return event;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ScheduleEvent edit(long id, String title, LocalDate planDate, LocalDateTime startsAt, LocalDateTime endsAt,
                              boolean autoStart, boolean reselectAutoStart, long version, List<Long> tagIds) {
        ScheduleEvent event = findAtVersion(id, version);
        validateTimes(planDate, startsAt, endsAt);
        event.edit(title, planDate, startsAt, endsAt, autoStart, reselectAutoStart);
        boolean changedTags = tagIds != null && tags.replaceScheduleTags(id, tagIds);
        repository.flush();
        if (changedTags && event.getVersion() == version) {
            entityManager.lock(event, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        }
        return event;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ScheduleEvent changeStatus(long id, ScheduleStatus status, long version) {
        return changeEventStatus(findAtVersion(id, version), status);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ScheduleEvent changeOccurrenceStatus(long id, ScheduleStatus status, long version) {
        ScheduleEvent event = repository.findVisibleOccurrenceForUpdate(id)
            .orElseThrow(ScheduleNotFoundException::new);
        return changeEventStatus(checkVersion(event, version), status);
    }

    private ScheduleEvent changeEventStatus(ScheduleEvent event, ScheduleStatus status) {
        if (!event.getStatus().canChangeTo(status)) {
            throw new ScheduleValidationException("현재 상태에서 선택한 상태로 변경할 수 없습니다.");
        }
        Instant now = clock.instant();
        boolean holdAutoStart = status == ScheduleStatus.SCHEDULED && event.isAutoStart()
            && withinAutoStartWindow(event, LocalDateTime.ofInstant(now, TIME_ZONE));
        if (status == ScheduleStatus.SKIPPED && event.getStatus() != ScheduleStatus.SKIPPED) {
            taskLinks.detachParents(List.of(event));
        }
        event.changeStatus(status, asUtc(now), holdAutoStart);
        repository.flush();
        return event;
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void delete(long id, long version) {
        if (version < 0) {
            throw new ScheduleValidationException("일정 버전은 0 이상이어야 합니다.");
        }
        ScheduleEvent event = findAtVersion(id, version);
        taskLinks.detachParents(List.of(event));
        event.delete(asUtc(clock.instant()));
        repository.flush();
    }

    @Transactional
    public void startDueEvents(Instant now) {
        LocalDateTime nowLocal = LocalDateTime.ofInstant(now, TIME_ZONE);
        repository.startDueEvents(ScheduleStatus.SCHEDULED, ScheduleStatus.IN_PROGRESS, nowLocal, asUtc(now),
            nowLocal.toLocalDate().atStartOfDay());
    }

    private ScheduleEvent findAtVersion(long id, long version) {
        return checkVersion(repository.findOneOffForUpdate(id).orElseThrow(ScheduleNotFoundException::new), version);
    }

    private static ScheduleEvent checkVersion(ScheduleEvent event, long version) {
        if (event.getVersion() != version) {
            throw new ScheduleVersionConflictException(event.getVersion());
        }
        return event;
    }

    private static void validateTimes(LocalDate planDate, LocalDateTime startsAt, LocalDateTime endsAt) {
        LocalDate nextDay = planDate.plusDays(1);
        if (startsAt.toLocalDate().isBefore(planDate) || startsAt.toLocalDate().isAfter(nextDay)) {
            throw new ScheduleValidationException("시작 시각은 계획 날짜 또는 다음 날이어야 합니다.");
        }
        if (endsAt != null && (!endsAt.isAfter(startsAt) || endsAt.toLocalDate().isAfter(nextDay))) {
            throw new ScheduleValidationException("종료 시각은 시작보다 늦고 계획 날짜 또는 다음 날이어야 합니다.");
        }
    }

    private static boolean withinAutoStartWindow(ScheduleEvent event, LocalDateTime nowLocal) {
        LocalDateTime startsAt = event.getStartsAt();
        LocalDateTime endsAt = event.getEndsAt();
        return startsAt != null && !nowLocal.isBefore(startsAt) && (endsAt == null
            ? startsAt.toLocalDate().equals(nowLocal.toLocalDate())
            : nowLocal.isBefore(endsAt));
    }

    private static boolean isRemaining(ScheduleEvent event, LocalDateTime nowLocal) {
        if (event.getStartsAt() == null) return false;
        ScheduleStatus status = event.getStatus();
        LocalDateTime endsAt = event.getEndsAt();
        if (endsAt == null) {
            return status == ScheduleStatus.SCHEDULED && !nowLocal.isBefore(event.getStartsAt());
        }
        return (status == ScheduleStatus.SCHEDULED || status == ScheduleStatus.IN_PROGRESS) && !nowLocal.isBefore(endsAt);
    }

    private static LocalDateTime asUtc(Instant instant) {
        return LocalDateTime.ofInstant(instant, ZoneOffset.UTC).truncatedTo(ChronoUnit.MICROS);
    }

    public record TodaySchedule(LocalDate planDate, Instant serverNow, List<ScheduleEvent> items,
                                List<ScheduleEvent> remaining, ScheduleEvent now, ScheduleEvent next) {
    }

    public static class ScheduleNotFoundException extends RuntimeException {
    }

    public static class ScheduleValidationException extends RuntimeException {
        public ScheduleValidationException(String message) {
            super(message);
        }
    }

    public static class ScheduleVersionConflictException extends OptimisticLockingFailureException {
        private final long currentVersion;

        public ScheduleVersionConflictException(long currentVersion) {
            super("The schedule version changed.");
            this.currentVersion = currentVersion;
        }

        public long getCurrentVersion() {
            return currentVersion;
        }
    }
}
