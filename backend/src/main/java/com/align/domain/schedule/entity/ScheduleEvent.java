package com.align.domain.schedule.entity;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Objects;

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
@Table(name = "schedule_event")
public class ScheduleEvent {

    @Column(name = "member_id", nullable = false, updatable = false)
    private long memberId;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "plan_date", nullable = false)
    private LocalDate planDate;

    @Column(name = "starts_at")
    private LocalDateTime startsAt;

    @Column(name = "ends_at")
    private LocalDateTime endsAt;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 16)
    private ScheduleStatus status;

    @Column(name = "auto_start", nullable = false)
    private boolean autoStart;

    @Column(name = "auto_start_held", nullable = false)
    private boolean autoStartHeld;

    @Column(name = "started_at_utc")
    private LocalDateTime startedAtUtc;

    @Column(name = "completed_at")
    private LocalDateTime completedAtUtc;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAtUtc;

    @Column(name = "routine_id")
    private Long routineId;

    @Column(name = "original_plan_date")
    private LocalDate originalPlanDate;

    @Column(name = "routine_rule_id")
    private Long routineRuleId;

    @Column(name = "is_exception", nullable = false)
    private boolean exception;

    @Column(name = "tags_overridden", nullable = false)
    private boolean tagsOverridden;

    @Column(name = "is_suppressed", nullable = false)
    private boolean suppressed;

    @Version
    @Column(nullable = false)
    private long version;

    protected ScheduleEvent() {
    }

    public ScheduleEvent(long memberId, String title, LocalDate planDate, LocalDateTime startsAt, LocalDateTime endsAt,
                         boolean autoStart) {
        this.memberId = memberId;
        this.title = title;
        this.planDate = planDate;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
        this.autoStart = autoStart;
        this.status = ScheduleStatus.SCHEDULED;
    }

    public static ScheduleEvent occurrence(long memberId, long routineId, long ruleId, String title, LocalDate planDate,
                                           LocalDateTime startsAt, LocalDateTime endsAt, boolean autoStart) {
        ScheduleEvent event = new ScheduleEvent(memberId, title, planDate, startsAt, endsAt, autoStart);
        event.routineId = routineId;
        event.originalPlanDate = planDate;
        event.routineRuleId = ruleId;
        return event;
    }

    public void editOccurrence(String title, LocalDate planDate, LocalDateTime startsAt, LocalDateTime endsAt,
                               boolean autoStart, boolean reselectAutoStart) {
        edit(title, planDate, startsAt, endsAt, autoStart, reselectAutoStart);
        exception = true;
    }

    public void applyRoutineRule(long ruleId, String title, LocalDateTime startsAt, LocalDateTime endsAt,
                                 boolean autoStart) {
        edit(title, originalPlanDate, startsAt, endsAt, autoStart, false);
        routineRuleId = ruleId;
        suppressed = false;
    }

    public boolean followsRoutineRule() {
        return deletedAtUtc == null && !exception && status == ScheduleStatus.SCHEDULED;
    }

    public boolean inheritsUpdatedRoutineTags() {
        return deletedAtUtc == null && exception && !tagsOverridden && status == ScheduleStatus.SCHEDULED;
    }

    public void inheritRoutineTagsFrom(long ruleId) {
        routineRuleId = ruleId;
    }

    public void overrideTags() {
        tagsOverridden = true;
    }

    public boolean isLinkable() {
        return deletedAtUtc == null && !suppressed && status != ScheduleStatus.SKIPPED;
    }

    public void suppressOccurrence() {
        suppressed = true;
    }

    public void edit(String title, LocalDate planDate, LocalDateTime startsAt, LocalDateTime endsAt,
                     boolean autoStart, boolean reselectAutoStart) {
        if (!Objects.equals(this.startsAt, startsAt) || !Objects.equals(this.endsAt, endsAt)
                || this.autoStart != autoStart || reselectAutoStart) {
            autoStartHeld = false;
        }
        this.title = title;
        this.planDate = planDate;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
        this.autoStart = autoStart;
    }

    public void changeStatus(ScheduleStatus nextStatus, LocalDateTime nowUtc, boolean holdAutoStart) {
        if (status == nextStatus) {
            return;
        }
        status = nextStatus;
        completedAtUtc = nextStatus == ScheduleStatus.COMPLETED ? nowUtc : null;
        autoStartHeld = nextStatus == ScheduleStatus.SCHEDULED && holdAutoStart;
        if (nextStatus == ScheduleStatus.IN_PROGRESS) {
            startedAtUtc = nowUtc;
        } else if (nextStatus == ScheduleStatus.SCHEDULED) {
            startedAtUtc = null;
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

    public LocalDate getPlanDate() {
        return planDate;
    }

    public Long getRoutineId() {
        return routineId;
    }

    public LocalDate getOriginalPlanDate() {
        return originalPlanDate;
    }

    public Long getRoutineRuleId() {
        return routineRuleId;
    }

    public boolean isException() {
        return exception;
    }

    public boolean isTagsOverridden() {
        return tagsOverridden;
    }

    public boolean isSuppressed() {
        return suppressed;
    }

    public LocalDateTime getStartsAt() {
        return startsAt;
    }

    public LocalDateTime getEndsAt() {
        return endsAt;
    }

    public ScheduleStatus getStatus() {
        return status;
    }

    public boolean isAutoStart() {
        return autoStart;
    }

    public LocalDateTime getStartedAtUtc() {
        return startedAtUtc;
    }

    public LocalDateTime getCompletedAtUtc() {
        return completedAtUtc;
    }

    public long getVersion() {
        return version;
    }
}
