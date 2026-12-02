package com.align.domain.task.entity;

import java.time.LocalDate;
import java.time.LocalDateTime;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "task")
public class Task {

    @Column(name = "member_id", nullable = false, updatable = false)
    private long memberId;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(name = "placement_mode", nullable = false, length = 12)
    private TaskPlacementMode placementMode;

    @Column(name = "plan_date")
    private LocalDate planDate;

    @Column(name = "starts_at")
    private LocalDateTime startsAt;

    @Column(name = "ends_at")
    private LocalDateTime endsAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAtUtc;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAtUtc;

    @Version
    @Column(nullable = false)
    private long version;

    protected Task() {
    }

    public Task(long memberId, String title) {
        this.memberId = memberId;
        this.title = title;
        placementMode = TaskPlacementMode.UNDATED;
    }

    public void rename(String title) {
        this.title = title;
    }

    public void place(TaskPlacementMode placementMode, LocalDate planDate, LocalDateTime startsAt, LocalDateTime endsAt) {
        this.placementMode = placementMode;
        this.planDate = planDate;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
    }

    public void changeCompletion(boolean completed, LocalDateTime nowUtc) {
        if (!completed) {
            completedAtUtc = null;
        } else if (completedAtUtc == null) {
            completedAtUtc = nowUtc;
        }
    }

    public void delete(LocalDateTime nowUtc) {
        deletedAtUtc = nowUtc;
    }

    public long getMemberId() {
        return memberId;
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public TaskPlacementMode getPlacementMode() {
        return placementMode;
    }

    public LocalDate getPlanDate() {
        return planDate;
    }

    public LocalDateTime getStartsAt() {
        return startsAt;
    }

    public LocalDateTime getEndsAt() {
        return endsAt;
    }

    public LocalDateTime getCompletedAtUtc() {
        return completedAtUtc;
    }

    public long getVersion() {
        return version;
    }
}
