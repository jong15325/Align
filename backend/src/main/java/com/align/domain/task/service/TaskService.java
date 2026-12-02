package com.align.domain.task.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.entity.ScheduleStatus;
import com.align.domain.tag.dto.TagResponse;
import com.align.domain.tag.service.TagService;
import com.align.domain.task.dto.TaskParentResponse;
import com.align.domain.task.dto.TaskResponse;
import com.align.domain.task.entity.Task;
import com.align.domain.task.entity.TaskPlacementMode;
import com.align.domain.task.repository.TaskQueryRepository;
import com.align.domain.task.repository.TaskRepository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

@Service
public class TaskService {

    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final TaskRepository repository;
    private final TaskQueryRepository queries;
    private final TaskLinkService links;
    private final TagService tags;
    private final EntityManager entityManager;
    private final Clock clock;

    public TaskService(TaskRepository repository, TaskQueryRepository queries, TaskLinkService links, TagService tags,
                       EntityManager entityManager, Clock clock) {
        this.repository = repository;
        this.queries = queries;
        this.links = links;
        this.tags = tags;
        this.entityManager = entityManager;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<TaskResponse> findByCompletion(long memberId, Boolean completed, Long tagId) {
        return responses(memberId, queries.findByCompletion(memberId, Boolean.TRUE.equals(completed), tagId));
    }

    @Transactional(readOnly = true)
    public List<TaskResponse> findIndependentOnPlanDates(long memberId, LocalDate from, LocalDate to) {
        return responses(memberId, queries.findIndependentOnPlanDates(memberId, from, to));
    }

    @Transactional(readOnly = true)
    public TaskResponse findById(long memberId, long id) {
        Task task = repository.findByMemberIdAndIdAndDeletedAtUtcIsNull(memberId, id).orElseThrow(TaskNotFoundException::new);
        return response(memberId, task);
    }

    @Transactional
    public TaskResponse create(long memberId, String title, LocalDate planDate, LocalDateTime startsAt, LocalDateTime endsAt,
                               List<Long> tagIds) {
        TaskPlacementMode mode = planDate == null ? TaskPlacementMode.UNDATED : TaskPlacementMode.DATE_ONLY;
        if (startsAt != null || endsAt != null) {
            mode = TaskPlacementMode.TIMED;
        }
        validatePlacement(mode, planDate, startsAt, endsAt, Map.of());
        Task task = new Task(memberId, normalizeTitle(title));
        task.place(mode, planDate, startsAt, endsAt);
        Task saved = repository.saveAndFlush(task);
        if (tagIds == null || tagIds.isEmpty()) {
            return TaskResponse.from(saved);
        }
        tags.replaceTaskTags(memberId, saved.getId(), tagIds);
        return response(memberId, saved);
    }

    @Transactional
    public TaskResponse edit(long memberId, long id, String title, List<Long> tagIds, long version) {
        if (title == null && tagIds == null) {
            throw new TaskValidationException("할 일 제목 또는 태그를 입력하세요.");
        }
        Task task = findAtVersion(memberId, id, version);
        return editAndRespond(task, title == null ? null : normalizeTitle(title), tagIds, false);
    }

    @Transactional
    public TaskResponse changeCompletion(long memberId, long id, boolean completed, long version) {
        Task task = findAtVersion(memberId, id, version);
        task.changeCompletion(completed, nowUtc());
        repository.flush();
        return response(memberId, task);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public TaskResponse changePlacement(long memberId, long id, TaskPlacementMode mode, LocalDate planDate, LocalDateTime startsAt,
                                        LocalDateTime endsAt,
                                        long version, String title, List<Long> tagIds, Map<Long, Long> parentVersions,
                                        FallbackLink fallbackLink) {
        validatePlacement(mode, planDate, startsAt, endsAt, parentVersions);
        if (fallbackLink != null && mode != TaskPlacementMode.DATE_ONLY) {
            throw new TaskValidationException("시간 미정으로 옮길 때만 마지막 해제 일정을 입력하세요.");
        }
        List<Long> previous = links.parentIds(memberId, id);
        Map<Long, ScheduleEvent> parents = links.lockParents(memberId, previous, parentVersions.keySet());
        Task task = findAtVersion(memberId, id, version);
        checkLinksUnchanged(task, previous);
        parentVersions.forEach((parentId, parentVersion) -> {
            ScheduleEvent parent = parents.get(parentId);
            if (parent == null || !parent.isLinkable() || parent.getVersion() != parentVersion) {
                throw new TaskParentConflictException(parentId, parent == null ? null : parent.getVersion());
            }
        });
        if (mode == TaskPlacementMode.DATE_ONLY && (task.getPlacementMode() == TaskPlacementMode.LINKED || fallbackLink != null)) {
            validateLastParentDate(planDate, previous, parents, fallbackLink);
        }
        String nextTitle = title == null ? null : normalizeTitle(title);
        boolean linksChanged = links.replace(memberId, id, previous, parentVersions.keySet(), parents);
        task.place(mode, planDate, startsAt, endsAt);
        return editAndRespond(task, nextTitle, tagIds, linksChanged);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void delete(long memberId, long id, long version) {
        List<Long> previous = links.parentIds(memberId, id);
        Map<Long, ScheduleEvent> parents = links.lockParents(memberId, previous, List.of());
        Task task = findAtVersion(memberId, id, version);
        checkLinksUnchanged(task, previous);
        links.replace(memberId, id, previous, List.of(), parents);
        tags.replaceTaskTags(memberId, id, List.of());
        task.delete(nowUtc());
    }

    private TaskResponse editAndRespond(Task task, String title, List<Long> tagIds, boolean linksChanged) {
        long memberId = task.getMemberId();
        long version = task.getVersion();
        if (title != null) {
            task.rename(title);
        }
        boolean tagsChanged = tagIds != null && tags.replaceTaskTags(memberId, task.getId(), tagIds);
        repository.flush();
        if ((linksChanged || tagsChanged) && task.getVersion() == version) {
            entityManager.lock(task, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
        }
        return response(memberId, task);
    }

    private void checkLinksUnchanged(Task task, List<Long> previous) {
        if (!previous.equals(links.parentIds(task.getMemberId(), task.getId()))) {
            throw new TaskVersionConflictException(task.getVersion());
        }
    }

    private static void validateLastParentDate(LocalDate planDate, List<Long> previous, Map<Long, ScheduleEvent> parents,
                                               FallbackLink fallbackLink) {
        if (fallbackLink == null && previous.size() != 1) {
            throw new TaskValidationException("마지막으로 해제할 연결 일정을 선택하세요.");
        }
        long parentId = fallbackLink == null ? previous.getFirst() : fallbackLink.id();
        ScheduleEvent parent = parents.get(parentId);
        if (!previous.contains(parentId) || parent == null || !parent.isLinkable() || !planDate.equals(parent.getPlanDate())
                || (fallbackLink != null && fallbackLink.version() != parent.getVersion())) {
            throw new TaskParentConflictException(parentId, parent == null ? null : parent.getVersion());
        }
    }

    private TaskResponse response(long memberId, Task task) {
        return responses(memberId, List.of(task)).getFirst();
    }

    private List<TaskResponse> responses(long memberId, List<Task> tasks) {
        if (tasks.isEmpty()) {
            return List.of();
        }
        List<Long> taskIds = tasks.stream().map(Task::getId).toList();
        List<Long> linkedIds = tasks.stream().filter(task -> task.getPlacementMode() == TaskPlacementMode.LINKED)
            .map(Task::getId).toList();
        Map<Long, List<ScheduleEvent>> parents = linkedIds.isEmpty() ? Map.of() : links.visibleParents(memberId, linkedIds);
        Map<Long, List<TagResponse>> taskTags = tags.findTaskTags(memberId, taskIds);
        LocalDateTime now = parents.isEmpty() ? null : LocalDateTime.ofInstant(clock.instant(), SEOUL);
        return tasks.stream().map(task -> {
            List<ScheduleEvent> taskParents = parents.getOrDefault(task.getId(), List.of());
            return TaskResponse.from(task, taskParents.isEmpty() ? task.getPlanDate() : displayDate(taskParents, now),
                taskParents.stream().map(TaskParentResponse::from).toList(), taskTags.getOrDefault(task.getId(), List.of()));
        }).toList();
    }

    private static LocalDate displayDate(List<ScheduleEvent> parents, LocalDateTime now) {
        return parents.stream().filter(parent -> parent.getStatus() == ScheduleStatus.SCHEDULED
                && (parent.getStartsAt() == null ? !parent.getPlanDate().isBefore(now.toLocalDate())
                    : parent.getStartsAt().isAfter(now)))
            .map(ScheduleEvent::getPlanDate).min(Comparator.naturalOrder())
            .orElseGet(() -> parents.stream().map(ScheduleEvent::getPlanDate).max(Comparator.naturalOrder()).orElseThrow());
    }

    private LocalDateTime nowUtc() {
        return LocalDateTime.ofInstant(clock.instant(), ZoneOffset.UTC).truncatedTo(ChronoUnit.MICROS);
    }

    private Task findAtVersion(long memberId, long id, long version) {
        Task task = repository.findActiveForUpdate(memberId, id).orElseThrow(TaskNotFoundException::new);
        if (task.getVersion() != version) {
            throw new TaskVersionConflictException(task.getVersion());
        }
        return task;
    }

    private static String normalizeTitle(String title) {
        if (title == null || title.isBlank()) {
            throw new TaskValidationException("할 일 제목을 입력하세요.");
        }
        String trimmed = title.strip();
        if (trimmed.codePointCount(0, trimmed.length()) > 200) {
            throw new TaskValidationException("할 일 제목은 200자 이하여야 합니다.");
        }
        return trimmed;
    }

    private static void validatePlacement(TaskPlacementMode mode, LocalDate planDate, LocalDateTime startsAt,
                                          LocalDateTime endsAt, Map<Long, Long> parents) {
        if (mode != TaskPlacementMode.LINKED && !parents.isEmpty()) {
            throw new TaskValidationException("일정 연결 배치에서만 연결할 일정을 입력하세요.");
        }
        if (mode != TaskPlacementMode.TIMED && endsAt != null) {
            throw new TaskValidationException("시간을 정한 할 일에만 종료 시각을 입력하세요.");
        }
        switch (mode) {
            case UNDATED -> {
                if (planDate != null || startsAt != null) {
                    throw new TaskValidationException("날짜 미정 할 일은 계획 날짜와 시작 시각을 비워야 합니다.");
                }
            }
            case DATE_ONLY -> {
                if (planDate == null || startsAt != null) {
                    throw new TaskValidationException("시간 미정 할 일에는 계획 날짜만 입력하세요.");
                }
            }
            case TIMED -> validateTimedPlacement(planDate, startsAt, endsAt);
            case LINKED -> {
                if (parents.isEmpty() || planDate != null || startsAt != null) {
                    throw new TaskValidationException("일정 연결 배치에는 연결할 일정만 하나 이상 입력하세요.");
                }
            }
        }
    }

    private static void validateTimedPlacement(LocalDate planDate, LocalDateTime startsAt, LocalDateTime endsAt) {
        if (planDate == null || startsAt == null) {
            throw new TaskValidationException("시각을 정하려면 계획 날짜와 시작 시각을 입력하세요.");
        }
        validatePlanTime(planDate, startsAt, "시작 시각");
        if (endsAt != null) {
            validatePlanTime(planDate, endsAt, "종료 시각");
            if (!endsAt.isAfter(startsAt)) {
                throw new TaskValidationException("종료 시각은 시작 시각보다 늦어야 합니다.");
            }
        }
    }

    private static void validatePlanTime(LocalDate planDate, LocalDateTime time, String field) {
        LocalDate actualDate = time.toLocalDate();
        if (!actualDate.equals(planDate) && !actualDate.equals(planDate.plusDays(1))) {
            throw new TaskValidationException(field + "은 계획 날짜 또는 다음 날이어야 합니다.");
        }
        if (time.getSecond() != 0 || time.getNano() != 0) {
            throw new TaskValidationException(field + "은 분 단위로 입력하세요.");
        }
    }

    public static class TaskNotFoundException extends RuntimeException {
    }

    public static class TaskValidationException extends RuntimeException {
        public TaskValidationException(String message) {
            super(message);
        }
    }

    public static class TaskVersionConflictException extends RuntimeException {
        private final long currentVersion;

        public TaskVersionConflictException(long currentVersion) {
            this.currentVersion = currentVersion;
        }

        public long getCurrentVersion() {
            return currentVersion;
        }
    }

    public static class TaskParentConflictException extends RuntimeException {
        private final Long parentId;
        private final Long currentVersion;

        public TaskParentConflictException(Long parentId, Long currentVersion) {
            this.parentId = parentId;
            this.currentVersion = currentVersion;
        }

        public Long getParentId() {
            return parentId;
        }

        public Long getCurrentVersion() {
            return currentVersion;
        }
    }

    public record FallbackLink(long id, long version) {
    }
}
