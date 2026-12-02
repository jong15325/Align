package com.align.domain.share.entity;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.align.domain.share.dto.PublicScheduleShareResponse;
import com.align.domain.share.dto.ScheduleShareItem;
import com.align.domain.share.dto.ScheduleShareMetadataResponse;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "schedule_share")
public class ScheduleShare {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "member_id", nullable = false, updatable = false)
    private long memberId;

    @Column(name = "plan_date", nullable = false, updatable = false)
    private LocalDate planDate;

    @Column(name = "token_hash", nullable = false, length = 64)
    private String tokenHash;

    @Column(name = "created_at_utc", nullable = false)
    private LocalDateTime createdAtUtc;

    @Column(name = "expires_at_utc", nullable = false)
    private LocalDateTime expiresAtUtc;

    @Column(name = "revoked_at_utc")
    private LocalDateTime revokedAtUtc;

    @Column(name = "show_titles", nullable = false)
    private boolean showTitles;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "snapshot_items", nullable = false, columnDefinition = "json")
    private List<ScheduleShareItem> items;

    protected ScheduleShare() {
    }

    public ScheduleShare(long memberId, LocalDate planDate) {
        this.memberId = memberId;
        this.planDate = planDate;
    }

    public void issue(String tokenHash, LocalDateTime createdAtUtc, LocalDateTime expiresAtUtc,
                      boolean showTitles, List<ScheduleShareItem> items) {
        this.tokenHash = tokenHash;
        this.createdAtUtc = createdAtUtc;
        this.expiresAtUtc = expiresAtUtc;
        this.revokedAtUtc = null;
        this.showTitles = showTitles;
        this.items = List.copyOf(items);
    }

    public ScheduleShareMetadataResponse metadata() {
        return new ScheduleShareMetadataResponse(planDate, createdAtUtc.toInstant(ZoneOffset.UTC),
            expiresAtUtc.toInstant(ZoneOffset.UTC), showTitles);
    }

    public PublicScheduleShareResponse publicSnapshot() {
        return new PublicScheduleShareResponse(planDate, createdAtUtc.toInstant(ZoneOffset.UTC),
            expiresAtUtc.toInstant(ZoneOffset.UTC), List.copyOf(items));
    }
}
