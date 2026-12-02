package com.align.domain.tag.entity;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "task_tag")
@AttributeOverride(name = "ownerId", column = @Column(name = "task_id", nullable = false))
public class TaskTag extends TagAssignment {

    protected TaskTag() {
    }

    public TaskTag(long memberId, long taskId, long tagId) {
        super(memberId, taskId, tagId);
    }
}
