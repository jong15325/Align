package com.align.domain.schedule.repository;

import static com.align.domain.schedule.entity.QScheduleEvent.scheduleEvent;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.stereotype.Repository;

import com.align.domain.schedule.dto.ScheduleWeekItem;
import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.entity.ScheduleStatus;
import com.querydsl.core.types.Projections;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.jpa.impl.JPAQueryFactory;

import jakarta.persistence.EntityManager;

@Repository
public class ScheduleSummaryRepository {

    private final JPAQueryFactory queryFactory;

    public ScheduleSummaryRepository(EntityManager entityManager) {
        this.queryFactory = new JPAQueryFactory(entityManager);
    }

    public ScheduleEvent findNow(long memberId) {
        return queryFactory.selectFrom(scheduleEvent)
            .where(visible(memberId), scheduleEvent.status.eq(ScheduleStatus.IN_PROGRESS))
            .orderBy(scheduleEvent.startedAtUtc.desc().nullsLast(), scheduleEvent.startsAt.asc().nullsLast(),
                scheduleEvent.id.asc())
            .fetchFirst();
    }

    public ScheduleEvent findNext(long memberId, LocalDate today, LocalDateTime nowLocal) {
        return queryFactory.selectFrom(scheduleEvent)
            .where(
                visible(memberId),
                scheduleEvent.status.eq(ScheduleStatus.SCHEDULED),
                scheduleEvent.startsAt.gt(nowLocal),
                scheduleEvent.planDate.eq(today).or(
                    scheduleEvent.planDate.eq(today.minusDays(1))
                        .and(scheduleEvent.startsAt.goe(today.atStartOfDay()))
                        .and(scheduleEvent.startsAt.lt(today.plusDays(1).atStartOfDay()))
                )
            )
            .orderBy(scheduleEvent.startsAt.asc(), scheduleEvent.id.asc())
            .fetchFirst();
    }

    public List<ScheduleWeekItem> findWeekItems(long memberId, LocalDate from, LocalDate to) {
        return queryFactory.select(Projections.constructor(ScheduleWeekItem.class,
                scheduleEvent.id, scheduleEvent.routineId, scheduleEvent.title, scheduleEvent.planDate, scheduleEvent.startsAt,
                scheduleEvent.endsAt, scheduleEvent.completedAtUtc, scheduleEvent.status))
            .from(scheduleEvent)
            .where(visible(memberId), scheduleEvent.planDate.between(from, to))
            .fetch();
    }

    private BooleanExpression visible(long memberId) {
        return scheduleEvent.memberId.eq(memberId)
            .and(scheduleEvent.deletedAtUtc.isNull())
            .and(scheduleEvent.suppressed.isFalse());
    }
}
