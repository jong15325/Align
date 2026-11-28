package com.align.domain.schedule.repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.schedule.entity.ScheduleStatus;

import jakarta.persistence.LockModeType;

public interface ScheduleRepository extends JpaRepository<ScheduleEvent, Long> {

    @Query("""
        select event from ScheduleEvent event
        where event.routineId is null and event.deletedAtUtc is null and event.suppressed = false
            and event.startsAt between :dayStart and :dayEnd
        order by event.startsAt, event.id
        """)
    List<ScheduleEvent> findOnActualDate(@Param("dayStart") LocalDateTime dayStart,
                                         @Param("dayEnd") LocalDateTime dayEnd);

    @Query("""
        select event from ScheduleEvent event
        where event.deletedAtUtc is null and event.suppressed = false
            and event.planDate = :planDate
        order by event.startsAt, event.id
        """)
    List<ScheduleEvent> findOnPlanDate(@Param("planDate") LocalDate planDate);

    Optional<ScheduleEvent> findByIdAndRoutineIdIsNullAndDeletedAtUtcIsNullAndSuppressedFalse(long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select event from ScheduleEvent event where event.id = :id")
    Optional<ScheduleEvent> findForUpdate(@Param("id") long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select event from ScheduleEvent event
        where event.id = :id and event.routineId is null and event.deletedAtUtc is null and event.suppressed = false
        """)
    Optional<ScheduleEvent> findOneOffForUpdate(@Param("id") long id);

    Optional<ScheduleEvent> findByIdAndRoutineIdIsNotNullAndDeletedAtUtcIsNullAndSuppressedFalse(long id);

    @Query("select event.routineId from ScheduleEvent event where event.id = :id and event.routineId is not null")
    Optional<Long> findRoutineIdOfOccurrence(@Param("id") long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select event from ScheduleEvent event
        where event.id = :id and event.routineId is not null and event.deletedAtUtc is null and event.suppressed = false
        """)
    Optional<ScheduleEvent> findVisibleOccurrenceForUpdate(@Param("id") long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select event from ScheduleEvent event
        where event.routineId = :routineId and event.originalPlanDate between :from and :to
        order by event.id
        """)
    List<ScheduleEvent> findOccurrencesForUpdateBetween(@Param("routineId") long routineId, @Param("from") LocalDate from,
                                                       @Param("to") LocalDate to);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select event from ScheduleEvent event
        where event.routineId = :routineId and event.originalPlanDate >= :from
        order by event.id
        """)
    List<ScheduleEvent> findOccurrencesForUpdateFrom(@Param("routineId") long routineId, @Param("from") LocalDate from);

    @Modifying
    @Query("""
        update ScheduleEvent event
        set event.status = :inProgress, event.startedAtUtc = :nowUtc, event.completedAtUtc = null,
            event.version = event.version + 1
        where event.status = :scheduled and event.autoStart = true and event.autoStartHeld = false
            and event.deletedAtUtc is null and event.suppressed = false
            and event.startsAt <= :nowLocal
            and (event.endsAt > :nowLocal or (event.endsAt is null and event.startsAt >= :dayStart))
        """)
    void startDueEvents(@Param("scheduled") ScheduleStatus scheduled,
        @Param("inProgress") ScheduleStatus inProgress, @Param("nowLocal") LocalDateTime nowLocal,
        @Param("nowUtc") LocalDateTime nowUtc, @Param("dayStart") LocalDateTime dayStart);
}
