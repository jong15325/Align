package com.align.domain.task.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.align.domain.task.entity.Task;

import jakarta.persistence.LockModeType;

public interface TaskRepository extends JpaRepository<Task, Long> {

    Optional<Task> findByMemberIdAndIdAndDeletedAtUtcIsNull(long memberId, long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select task from Task task
        where task.memberId = :memberId and task.id = :id and task.deletedAtUtc is null
        """)
    Optional<Task> findActiveForUpdate(@Param("memberId") long memberId, @Param("id") long id);
}
