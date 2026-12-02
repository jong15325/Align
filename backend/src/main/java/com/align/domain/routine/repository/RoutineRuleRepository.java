package com.align.domain.routine.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.align.domain.routine.entity.RoutineRule;

import jakarta.persistence.LockModeType;

public interface RoutineRuleRepository extends JpaRepository<RoutineRule, Long> {

    @Query("""
        select rule from RoutineRule rule
        where rule.memberId = :memberId and rule.supersededAtUtc is null
        order by rule.effectiveFrom desc, rule.id desc
        """)
    List<RoutineRule> findCurrentRules(@Param("memberId") long memberId);

    List<RoutineRule> findByMemberIdAndRoutineIdAndSupersededAtUtcIsNullOrderByEffectiveFromDescIdDesc(long memberId, long routineId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        select rule from RoutineRule rule
        where rule.memberId = :memberId and rule.routineId = :routineId and rule.supersededAtUtc is null
        order by rule.effectiveFrom desc, rule.id desc
        """)
    List<RoutineRule> findCurrentRulesForUpdate(@Param("memberId") long memberId, @Param("routineId") long routineId);
}
