package com.align.domain.task.repository;

import static com.align.domain.tag.entity.QTaskTag.taskTag;
import static com.align.domain.task.entity.QTask.task;
import static com.align.domain.task.entity.TaskPlacementMode.DATE_ONLY;
import static com.align.domain.task.entity.TaskPlacementMode.TIMED;

import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Repository;

import com.align.domain.task.entity.Task;
import com.querydsl.jpa.JPAExpressions;
import com.querydsl.jpa.impl.JPAQueryFactory;

import jakarta.persistence.EntityManager;

@Repository
public class TaskQueryRepository {

    private final JPAQueryFactory queryFactory;

    public TaskQueryRepository(EntityManager entityManager) {
        queryFactory = new JPAQueryFactory(entityManager);
    }

    public List<Task> findByCompletion(long memberId, boolean completed, Long tagId) {
        return queryFactory.selectFrom(task)
            .where(task.memberId.eq(memberId), task.deletedAtUtc.isNull(),
                completed ? task.completedAtUtc.isNotNull() : task.completedAtUtc.isNull(),
                tagId == null ? null : JPAExpressions.selectOne().from(taskTag)
                    .where(taskTag.memberId.eq(task.memberId), taskTag.ownerId.eq(task.id), taskTag.tagId.eq(tagId)).exists())
            .orderBy(task.id.asc())
            .fetch();
    }

    public List<Task> findIndependentOnPlanDates(long memberId, LocalDate from, LocalDate to) {
        return queryFactory.selectFrom(task)
            .where(
                task.memberId.eq(memberId),
                task.deletedAtUtc.isNull(),
                task.planDate.between(from, to),
                task.placementMode.eq(TIMED).or(task.placementMode.eq(DATE_ONLY).and(task.completedAtUtc.isNull()))
            )
            .orderBy(task.id.asc())
            .fetch();
    }
}
