package com.align.domain.tag.entity;

import java.io.Serializable;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.MappedSuperclass;

@MappedSuperclass
@IdClass(TagAssignment.Key.class)
public abstract class TagAssignment {

    @Column(name = "member_id", nullable = false, updatable = false)
    private long memberId;

    @Id
    private Long ownerId;

    @Id
    @Column(name = "tag_id", nullable = false)
    private Long tagId;

    protected TagAssignment() {
    }

    protected TagAssignment(long memberId, long ownerId, long tagId) {
        this.memberId = memberId;
        this.ownerId = ownerId;
        this.tagId = tagId;
    }

    public static class Key implements Serializable {
        private Long ownerId;
        private Long tagId;

        public Key() {
        }

        @Override
        public boolean equals(Object value) {
            return value instanceof Key key && Objects.equals(ownerId, key.ownerId) && Objects.equals(tagId, key.tagId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(ownerId, tagId);
        }
    }
}
