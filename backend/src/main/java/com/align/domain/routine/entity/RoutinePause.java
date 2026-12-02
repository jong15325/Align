package com.align.domain.routine.entity;

import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "routine_pause")
public class RoutinePause {

    @Column(name = "member_id", nullable = false, updatable = false)
    private long memberId;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "routine_id", nullable = false)
    private Long routineId;

    @Column(name = "paused_from", nullable = false)
    private LocalDate pausedFrom;

    @Column(name = "resumed_on")
    private LocalDate resumedOn;

    protected RoutinePause() {
    }

    public RoutinePause(long memberId, long routineId, LocalDate pausedFrom) {
        this.memberId = memberId;
        this.routineId = routineId;
        this.pausedFrom = pausedFrom;
    }

    public boolean includes(LocalDate date) {
        return !date.isBefore(pausedFrom) && (resumedOn == null || date.isBefore(resumedOn));
    }

    public boolean isOpen() {
        return resumedOn == null;
    }

    public boolean affectsDatesFrom(LocalDate date) {
        return isOpen() || (resumedOn.isAfter(pausedFrom) && resumedOn.isAfter(date));
    }

    public void resumeOn(LocalDate date) {
        resumedOn = date;
    }

    public LocalDate getPausedFrom() {
        return pausedFrom;
    }

    public Long getRoutineId() {
        return routineId;
    }

    public LocalDate getResumedOn() {
        return resumedOn;
    }
}
