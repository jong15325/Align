package com.align.domain.routine.repository;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.align.domain.routine.entity.RoutinePause;

import jakarta.persistence.LockModeType;

public interface RoutinePauseRepository extends JpaRepository<RoutinePause, Long> {

    @Query("""
        select pause from RoutinePause pause
        where pause.resumedOn is null or (pause.resumedOn > :from and pause.resumedOn > pause.pausedFrom)
        """)
    List<RoutinePause> findRecentAndUpcomingPauses(@Param("from") LocalDate from);

    List<RoutinePause> findByRoutineId(long routineId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select pause from RoutinePause pause where pause.routineId = :routineId order by pause.id")
    List<RoutinePause> findPausesForUpdate(@Param("routineId") long routineId);
}
