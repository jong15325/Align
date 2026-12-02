package com.align.domain.tag.entity;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "schedule_event_tag")
@AttributeOverride(name = "ownerId", column = @Column(name = "schedule_event_id", nullable = false))
public class ScheduleEventTag extends TagAssignment {

    protected ScheduleEventTag() {
    }

    public ScheduleEventTag(long memberId, long eventId, long tagId) {
        super(memberId, eventId, tagId);
    }
}
