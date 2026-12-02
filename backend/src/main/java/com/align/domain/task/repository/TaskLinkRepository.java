package com.align.domain.task.repository;

import static com.align.domain.schedule.entity.QScheduleEvent.scheduleEvent;
import static com.align.domain.task.entity.QTask.task;
import static com.align.domain.task.entity.QTaskScheduleLink.taskScheduleLink;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Repository;

import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.entity.ScheduleStatus;
import com.align.domain.task.entity.Task;
import com.align.domain.task.entity.TaskScheduleLink;
import com.querydsl.core.Tuple;
import com.querydsl.core.types.Expression;
import com.querydsl.jpa.impl.JPAQueryFactory;

import jakarta.persistence.EntityManager;

@Repository
public class TaskLinkRepository {

    private final EntityManager entityManager;
    private final JPAQueryFactory query;

    public TaskLinkRepository(EntityManager entityManager) {
        this.entityManager = entityManager;
        this.query = new JPAQueryFactory(entityManager);
    }

    public List<Long> findParentIds(long memberId, long taskId) {
        return query.select(taskScheduleLink.scheduleEventId).from(taskScheduleLink)
            .where(taskScheduleLink.memberId.eq(memberId), taskScheduleLink.taskId.eq(taskId))
            .orderBy(taskScheduleLink.scheduleEventId.asc()).fetch();
    }

    public List<Long> findTaskIds(long memberId, Collection<Long> parentIds) {
        return query.select(taskScheduleLink.taskId).distinct().from(taskScheduleLink)
            .where(taskScheduleLink.memberId.eq(memberId), taskScheduleLink.scheduleEventId.in(parentIds))
            .orderBy(taskScheduleLink.taskId.asc()).fetch();
    }

    public Map<Long, List<Long>> findParentIdsByTaskIds(long memberId, Collection<Long> taskIds) {
        return group(query.select(taskScheduleLink.taskId, taskScheduleLink.scheduleEventId).from(taskScheduleLink)
            .where(taskScheduleLink.memberId.eq(memberId), taskScheduleLink.taskId.in(taskIds)).fetch(),
            taskScheduleLink.taskId, taskScheduleLink.scheduleEventId);
    }

    public Map<Long, List<ScheduleEvent>> findVisibleParents(long memberId, Collection<Long> taskIds) {
        return group(query.select(taskScheduleLink.taskId, scheduleEvent).from(taskScheduleLink, scheduleEvent)
            .where(taskScheduleLink.memberId.eq(memberId), taskScheduleLink.taskId.in(taskIds),
                scheduleEvent.memberId.eq(memberId), scheduleEvent.id.eq(taskScheduleLink.scheduleEventId),
                scheduleEvent.deletedAtUtc.isNull(), scheduleEvent.suppressed.isFalse(),
                scheduleEvent.status.ne(ScheduleStatus.SKIPPED))
            .orderBy(scheduleEvent.planDate.asc(), scheduleEvent.startsAt.asc(), scheduleEvent.id.asc()).fetch(),
            taskScheduleLink.taskId, scheduleEvent);
    }

    public Map<Long, List<Task>> findActiveTasks(long memberId, Collection<Long> parentIds) {
        return group(query.select(taskScheduleLink.scheduleEventId, task).from(taskScheduleLink, task)
            .where(taskScheduleLink.memberId.eq(memberId), taskScheduleLink.scheduleEventId.in(parentIds),
                task.memberId.eq(memberId), task.id.eq(taskScheduleLink.taskId), task.deletedAtUtc.isNull())
            .orderBy(task.id.asc()).fetch(), taskScheduleLink.scheduleEventId, task);
    }

    public void add(long memberId, long taskId, Collection<Long> parentIds) {
        parentIds.forEach(parentId -> entityManager.persist(new TaskScheduleLink(memberId, taskId, parentId)));
    }

    public void remove(long memberId, long taskId, Collection<Long> parentIds) {
        if (!parentIds.isEmpty()) {
            query.delete(taskScheduleLink)
                .where(taskScheduleLink.memberId.eq(memberId), taskScheduleLink.taskId.eq(taskId),
                    taskScheduleLink.scheduleEventId.in(parentIds)).execute();
        }
    }

    private static <V> Map<Long, List<V>> group(List<Tuple> rows, Expression<Long> key, Expression<V> value) {
        Map<Long, List<V>> grouped = new LinkedHashMap<>();
        for (Tuple row : rows) {
            grouped.computeIfAbsent(row.get(key), ignored -> new ArrayList<>()).add(row.get(value));
        }
        return grouped;
    }
}
