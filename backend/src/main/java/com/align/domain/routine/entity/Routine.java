package com.align.domain.routine.entity;

import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "routine")
public class Routine {

    @Column(name = "member_id", nullable = false, updatable = false)
    private long memberId;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "starts_on", nullable = false)
    private LocalDate startsOn;

    @Column(name = "ends_before")
    private LocalDate endsBefore;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAtUtc;

    @Version
    @Column(nullable = false)
    private long version;

    protected Routine() {
    }

    public Routine(long memberId, LocalDate startsOn) {
        this.memberId = memberId;
        this.startsOn = startsOn;
    }

    public boolean includes(LocalDate date) {
        return !date.isBefore(startsOn) && (endsBefore == null || date.isBefore(endsBefore));
    }

    public void endBefore(LocalDate date) {
        endsBefore = date;
    }

    public boolean isDeleted() {
        return deletedAtUtc != null;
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

    public LocalDate getStartsOn() {
        return startsOn;
    }

    public LocalDate getEndsBefore() {
        return endsBefore;
    }

    public long getVersion() {
        return version;
    }
}
