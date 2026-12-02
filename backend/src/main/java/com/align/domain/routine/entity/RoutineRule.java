package com.align.domain.routine.entity;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.List;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "routine_rule")
public class RoutineRule {

    private static final LocalDate LAST_PLAN_DATE = LocalDate.of(9999, 12, 31);

    @Column(name = "member_id", nullable = false, updatable = false)
    private long memberId;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "routine_id", nullable = false)
    private Long routineId;

    @Column(name = "effective_from", nullable = false)
    private LocalDate effectiveFrom;

    @Column(name = "superseded_at")
    private LocalDateTime supersededAtUtc;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "weekdays_mask", nullable = false, columnDefinition = "TINYINT UNSIGNED")
    private byte weekdaysMask;

    @Column(name = "start_time")
    private LocalTime startTime;

    @Column(name = "end_time")
    private LocalTime endTime;

    @Column(name = "start_day_offset", nullable = false)
    private byte startDayOffset;

    @Column(name = "end_day_offset", nullable = false)
    private byte endDayOffset;

    @Column(name = "auto_start", nullable = false)
    private boolean autoStart;

    protected RoutineRule() {
    }

    public RoutineRule(long memberId, long routineId, LocalDate effectiveFrom, String title, int weekdaysMask,
                       TimeOnPlanDate start, TimeOnPlanDate end, boolean autoStart) {
        this.memberId = memberId;
        this.routineId = routineId;
        this.effectiveFrom = effectiveFrom;
        this.title = title;
        this.weekdaysMask = (byte) weekdaysMask;
        if (start != null) {
            this.startTime = start.time();
            this.startDayOffset = (byte) start.dayOffset();
        }
        if (end != null) {
            this.endTime = end.time();
            this.endDayOffset = (byte) end.dayOffset();
        }
        this.autoStart = autoStart;
    }

    public void supersede(LocalDateTime nowUtc) {
        supersededAtUtc = nowUtc;
    }

    public boolean repeatsOn(LocalDate date) {
        return (weekdaysMask & (1 << date.getDayOfWeek().ordinal())) != 0
            && (date.isBefore(LAST_PLAN_DATE) || (startDayOffset == 0 && endDayOffset == 0));
    }

    public long getMemberId() {
        return memberId;
    }

    public Long getId() {
        return id;
    }

    public Long getRoutineId() {
        return routineId;
    }

    public LocalDate getEffectiveFrom() {
        return effectiveFrom;
    }

    public String getTitle() {
        return title;
    }

    public List<Weekday> getWeekdays() {
        return Arrays.stream(Weekday.values()).filter(day -> (weekdaysMask & day.mask()) != 0).toList();
    }

    public TimeOnPlanDate getStart() {
        return startTime == null ? null : new TimeOnPlanDate(startTime, startDayOffset);
    }

    public TimeOnPlanDate getEnd() {
        return endTime == null ? null : new TimeOnPlanDate(endTime, endDayOffset);
    }

    public boolean isAutoStart() {
        return autoStart;
    }

    public LocalDateTime startsAt(LocalDate planDate) {
        return startTime == null ? null : planDate.plusDays(startDayOffset).atTime(startTime);
    }

    public LocalDateTime endsAt(LocalDate planDate) {
        return endTime == null ? null : planDate.plusDays(endDayOffset).atTime(endTime);
    }

    public enum Weekday {
        MON, TUE, WED, THU, FRI, SAT, SUN;

        public int mask() {
            return 1 << ordinal();
        }
    }

    public record TimeOnPlanDate(LocalTime time, int dayOffset) {
    }
}
