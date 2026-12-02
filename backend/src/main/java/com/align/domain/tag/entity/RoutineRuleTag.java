package com.align.domain.tag.entity;

import jakarta.persistence.AttributeOverride;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "routine_rule_tag")
@AttributeOverride(name = "ownerId", column = @Column(name = "routine_rule_id", nullable = false))
public class RoutineRuleTag extends TagAssignment {

    protected RoutineRuleTag() {
    }

    public RoutineRuleTag(long memberId, long ruleId, long tagId) {
        super(memberId, ruleId, tagId);
    }
}
