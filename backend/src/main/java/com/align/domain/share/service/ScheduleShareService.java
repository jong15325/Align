package com.align.domain.share.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.align.domain.member.service.MemberService;
import com.align.domain.routine.service.RoutineOccurrenceService;
import com.align.domain.share.dto.PublicScheduleShareResponse;
import com.align.domain.share.dto.ScheduleShareCreatedResponse;
import com.align.domain.share.dto.ScheduleShareItem;
import com.align.domain.share.dto.ScheduleShareMetadataResponse;
import com.align.domain.share.entity.ScheduleShare;
import com.align.domain.share.repository.ScheduleShareRepository;

@Service
public class ScheduleShareService {

    private final ScheduleShareRepository shares;
    private final RoutineOccurrenceService occurrences;
    private final ScheduleShareIssuer issuer;
    private final MemberService members;
    private final Clock clock;

    public ScheduleShareService(ScheduleShareRepository shares, RoutineOccurrenceService occurrences,
                                ScheduleShareIssuer issuer, MemberService members, Clock clock) {
        this.shares = shares;
        this.occurrences = occurrences;
        this.issuer = issuer;
        this.members = members;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public Optional<ScheduleShareMetadataResponse> findActive(long memberId, LocalDate planDate) {
        return shares.findByMemberIdAndPlanDateAndRevokedAtUtcIsNullAndExpiresAtUtcAfter(memberId, planDate, nowUtc())
            .map(ScheduleShare::metadata);
    }

    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public ScheduleShareCreatedResponse create(long memberId, LocalDate planDate, boolean showTitles, int expiresInDays,
                                              List<ScheduleShareItem> preview) {
        if (expiresInDays != 1 && expiresInDays != 7 && expiresInDays != 30) {
            throw new IllegalArgumentException("공유 기간은 1일, 7일 또는 30일이어야 합니다.");
        }
        if (preview == null || preview.stream().anyMatch(item -> item == null || item.startsAt() == null)) {
            throw new IllegalArgumentException("공유할 시간표 미리보기를 확인하세요.");
        }
        List<ScheduleShareItem> confirmed = List.copyOf(preview);
        // Occurrence creation locks routines and checks the member foreign key. Finish it before locking the member.
        occurrences.ensureRange(memberId, planDate, planDate);
        return issuer.issue(memberId, planDate, showTitles, expiresInDays, confirmed);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void revoke(long memberId, LocalDate planDate) {
        members.lockForScheduleShare(memberId);
        shares.revoke(memberId, planDate, nowUtc());
    }

    @Transactional(readOnly = true)
    public Optional<PublicScheduleShareResponse> findPublic(String token) {
        if (!ScheduleShareToken.isValid(token)) {
            return Optional.empty();
        }
        return shares.findByTokenHashAndRevokedAtUtcIsNullAndExpiresAtUtcAfter(ScheduleShareToken.hash(token), nowUtc())
            .map(ScheduleShare::publicSnapshot);
    }

    private LocalDateTime nowUtc() {
        return LocalDateTime.ofInstant(clock.instant(), ZoneOffset.UTC).truncatedTo(ChronoUnit.MICROS);
    }

    public static class PreviewChangedException extends RuntimeException {
        public PreviewChangedException() {
            super("시간표가 변경되었습니다. 최신 미리보기를 확인한 후 다시 시도하세요.");
        }
    }
}
