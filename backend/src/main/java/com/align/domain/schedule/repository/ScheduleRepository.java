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
        where event.memberId = :memberId and event.routineId is null
            and event.deletedAtUtc is null and event.suppressed = false
            and event.startsAt between :dayStart and :dayEnd
        order by event.startsAt, event.id
        """)
    List<ScheduleEvent> findOnActualDate(@Param("memberId") long memberId, @Param("dayStart") LocalDateTime dayStart,
                                         @Param("dayEnd") LocalDateTime dayEnd);

    @Query("""
        select event from ScheduleEvent event
        where event.memberId = :memberId and event.deletedAtUtc is null and event.suppressed = false
            and event.planDate = :planDate
        order by event.startsAt, event.id
        """)
    List<ScheduleEvent> findOnPlanDate(@Param("memberId") long memberId, @Param("planDate") LocalDate planDate);

    Optional<ScheduleEvent> findByMemberIdAndIdAndRoutineIdIsNullAndDeletedAtUtcIsNullAndSuppressedFalse(long memberId, long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select event from ScheduleEvent event where event.memberId = :memberId and event.id = :id")
    Optional<ScheduleEvent> findForUpdate(@Param("memberId") long memberId, @Param("id") long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select event from ScheduleEvent event
        where event.memberId = :memberId and event.id = :id and event.routineId is null
            and event.deletedAtUtc is null and event.suppressed = false
        """)
    Optional<ScheduleEvent> findOneOffForUpdate(@Param("memberId") long memberId, @Param("id") long id);

    Optional<ScheduleEvent> findByMemberIdAndIdAndRoutineIdIsNotNullAndDeletedAtUtcIsNullAndSuppressedFalse(long memberId, long id);

    @Query("""
        select event.routineId from ScheduleEvent event
        where event.memberId = :memberId and event.id = :id and event.routineId is not null
        """)
    Optional<Long> findRoutineIdOfOccurrence(@Param("memberId") long memberId, @Param("id") long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select event from ScheduleEvent event
        where event.memberId = :memberId and event.id = :id and event.routineId is not null
            and event.deletedAtUtc is null and event.suppressed = false
        """)
    Optional<ScheduleEvent> findVisibleOccurrenceForUpdate(@Param("memberId") long memberId, @Param("id") long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select event from ScheduleEvent event
        where event.memberId = :memberId and event.routineId = :routineId and event.originalPlanDate between :from and :to
        order by event.id
        """)
    List<ScheduleEvent> findOccurrencesForUpdateBetween(@Param("memberId") long memberId, @Param("routineId") long routineId,
        @Param("from") LocalDate from, @Param("to") LocalDate to);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select event from ScheduleEvent event
        where event.memberId = :memberId and event.routineId = :routineId and event.originalPlanDate >= :from
        order by event.id
        """)
    List<ScheduleEvent> findOccurrencesForUpdateFrom(@Param("memberId") long memberId, @Param("routineId") long routineId,
        @Param("from") LocalDate from);

    String DUE_EVENT = """
        event.status = :scheduled and event.autoStart = true and event.autoStartHeld = false
            and event.deletedAtUtc is null and event.suppressed = false
            and event.startsAt <= :nowLocal
            and (event.endsAt > :nowLocal or (event.endsAt is null and event.startsAt >= :dayStart))
        """;

    @Query("""
        select routine.memberId from Routine routine
        where routine.startsOn <= :today and (routine.endsBefore is null or routine.endsBefore > :yesterday)
        union
        select event.memberId from ScheduleEvent event where
        """ + DUE_EVENT)
    List<Long> findAutoStartMemberIds(@Param("today") LocalDate today, @Param("yesterday") LocalDate yesterday,
        @Param("scheduled") ScheduleStatus scheduled, @Param("nowLocal") LocalDateTime nowLocal,
        @Param("dayStart") LocalDateTime dayStart);

    @Modifying
    @Query("""
        update ScheduleEvent event
        set event.status = :inProgress, event.startedAtUtc = :nowUtc, event.completedAtUtc = null,
            event.version = event.version + 1
        where event.memberId = :memberId and
        """ + DUE_EVENT)
    void startDueEvents(@Param("memberId") long memberId, @Param("scheduled") ScheduleStatus scheduled,
        @Param("inProgress") ScheduleStatus inProgress, @Param("nowLocal") LocalDateTime nowLocal,
        @Param("nowUtc") LocalDateTime nowUtc, @Param("dayStart") LocalDateTime dayStart);
}
