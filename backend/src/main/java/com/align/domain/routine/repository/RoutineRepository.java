package com.align.domain.routine.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.align.domain.routine.entity.Routine;

import jakarta.persistence.LockModeType;

public interface RoutineRepository extends JpaRepository<Routine, Long> {

    List<Routine> findByDeletedAtUtcIsNullOrderByIdAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select routine from Routine routine where routine.id = :id")
    Optional<Routine> findForUpdate(@Param("id") long id);

    @Query("""
        select routine.id from Routine routine
        where routine.startsOn <= :to and (routine.endsBefore is null or routine.endsBefore > :from)
        order by routine.id
        """)
    List<Long> findIdsIntersecting(@Param("from") LocalDate from, @Param("to") LocalDate to);
}
