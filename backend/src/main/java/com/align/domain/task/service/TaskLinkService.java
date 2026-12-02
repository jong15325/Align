package com.align.domain.task.service;

import static java.util.Comparator.comparing;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.stream.Stream;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.align.domain.routine.repository.RoutineRepository;
import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.repository.ScheduleRepository;
import com.align.domain.tag.dto.TagResponse;
import com.align.domain.tag.service.TagService;
import com.align.domain.task.dto.LinkedTaskResponse;
import com.align.domain.task.entity.Task;
import com.align.domain.task.entity.TaskPlacementMode;
import com.align.domain.task.repository.TaskLinkRepository;
import com.align.domain.task.repository.TaskRepository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

@Service
public class TaskLinkService {

    private final TaskLinkRepository links;
    private final TaskRepository tasks;
    private final ScheduleRepository schedules;
    private final RoutineRepository routines;
    private final TagService tags;
    private final EntityManager entityManager;

    public TaskLinkService(TaskLinkRepository links, TaskRepository tasks, ScheduleRepository schedules,
                           RoutineRepository routines, TagService tags, EntityManager entityManager) {
        this.links = links;
        this.tasks = tasks;
        this.schedules = schedules;
        this.routines = routines;
        this.tags = tags;
        this.entityManager = entityManager;
    }

    @Transactional(readOnly = true)
    public Map<Long, List<LinkedTaskResponse>> linkedTasksByParent(long memberId, List<Long> parentIds) {
        if (parentIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, List<Task>> byParent = links.findActiveTasks(memberId, parentIds);
        List<Long> taskIds = byParent.values().stream().flatMap(Collection::stream).map(Task::getId).distinct().toList();
        Map<Long, List<TagResponse>> taskTags = tags.findTaskTags(memberId, taskIds);
        Map<Long, List<LinkedTaskResponse>> responses = new LinkedHashMap<>();
        byParent.forEach((parentId, linkedTasks) -> responses.put(parentId, linkedTasks.stream()
            .map(task -> LinkedTaskResponse.from(task, taskTags.getOrDefault(task.getId(), List.of()))).toList()));
        return responses;
    }

    // The caller holds the relevant routine and parent locks in a READ_COMMITTED transaction.
    @Transactional(propagation = Propagation.MANDATORY)
    public void detachParents(long memberId, List<ScheduleEvent> parents) {
        if (parents.isEmpty()) {
            return;
        }
        Map<Long, ScheduleEvent> orderedParents = new TreeMap<>();
        parents.forEach(parent -> orderedParents.put(parent.getId(), parent));
        List<Task> lockedTasks = links.findTaskIds(memberId, orderedParents.keySet()).stream()
            .map(id -> tasks.findActiveForUpdate(memberId, id)).flatMap(Optional::stream).toList();
        if (lockedTasks.isEmpty()) {
            return;
        }
        Map<Long, List<Long>> current = links.findParentIdsByTaskIds(memberId, lockedTasks.stream().map(Task::getId).toList());
        var changedParents = new TreeSet<Long>();
        for (Task task : lockedTasks) {
            List<Long> allParentIds = current.getOrDefault(task.getId(), List.of());
            List<Long> removed = allParentIds.stream().filter(orderedParents::containsKey).toList();
            if (removed.isEmpty()) {
                continue;
            }
            links.remove(memberId, task.getId(), removed);
            changedParents.addAll(removed);
            if (removed.size() == allParentIds.size()) {
                ScheduleEvent last = removed.stream().map(orderedParents::get)
                    .max(comparing(ScheduleEvent::getPlanDate).thenComparing(ScheduleEvent::getId)).orElseThrow();
                task.place(TaskPlacementMode.DATE_ONLY, last.getPlanDate(), null, null);
            } else {
                forceIncrement(task);
            }
        }
        changedParents.forEach(id -> forceIncrement(orderedParents.get(id)));
        tasks.flush();
    }

    List<Long> parentIds(long memberId, long taskId) {
        return links.findParentIds(memberId, taskId);
    }

    Map<Long, List<ScheduleEvent>> visibleParents(long memberId, Collection<Long> taskIds) {
        return taskIds.isEmpty() ? Map.of() : links.findVisibleParents(memberId, taskIds);
    }

    Map<Long, ScheduleEvent> lockParents(long memberId, List<Long> previous, Collection<Long> requested) {
        List<Long> ids = Stream.concat(previous.stream(), requested.stream()).distinct().sorted().toList();
        ids.stream().map(id -> schedules.findRoutineIdOfOccurrence(memberId, id)).flatMap(Optional::stream)
            .distinct().sorted().forEach(id -> routines.findForUpdate(memberId, id));
        Map<Long, ScheduleEvent> parents = new LinkedHashMap<>();
        for (long id : ids) {
            schedules.findForUpdate(memberId, id).ifPresent(parent -> parents.put(id, parent));
        }
        return parents;
    }

    boolean replace(long memberId, long taskId, List<Long> previous, Collection<Long> requested, Map<Long, ScheduleEvent> parents) {
        List<Long> removed = previous.stream().filter(id -> !requested.contains(id)).toList();
        List<Long> added = requested.stream().filter(id -> !previous.contains(id)).toList();
        links.remove(memberId, taskId, removed);
        links.add(memberId, taskId, added);
        Stream.concat(removed.stream(), added.stream()).sorted().map(parents::get)
            .filter(Objects::nonNull).forEach(this::forceIncrement);
        return !removed.isEmpty() || !added.isEmpty();
    }

    private void forceIncrement(Object entity) {
        entityManager.lock(entity, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
    }
}
