package com.align.domain.share.repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.align.domain.share.entity.ScheduleShare;

public interface ScheduleShareRepository extends JpaRepository<ScheduleShare, Long> {

    Optional<ScheduleShare> findByMemberIdAndPlanDate(long memberId, LocalDate planDate);

    Optional<ScheduleShare> findByMemberIdAndPlanDateAndRevokedAtUtcIsNullAndExpiresAtUtcAfter(
        long memberId, LocalDate planDate, LocalDateTime nowUtc);

    Optional<ScheduleShare> findByTokenHashAndRevokedAtUtcIsNullAndExpiresAtUtcAfter(String tokenHash, LocalDateTime nowUtc);

    @Modifying
    @Query("""
        update ScheduleShare share set share.revokedAtUtc = :now
        where share.memberId = :memberId and share.planDate = :planDate and share.revokedAtUtc is null
        """)
    void revoke(@Param("memberId") long memberId, @Param("planDate") LocalDate planDate, @Param("now") LocalDateTime nowUtc);
}
