package com.align.domain.tag.repository;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Repository;

import com.align.domain.tag.entity.RoutineRuleTag;
import com.align.domain.tag.entity.ScheduleEventTag;
import com.align.domain.tag.entity.Tag;
import com.align.domain.tag.entity.TagAssignment;
import com.align.domain.tag.entity.TaskTag;

import jakarta.persistence.EntityManager;
import jakarta.persistence.Tuple;

@Repository
public class TagAssignmentRepository {

    private final EntityManager entityManager;

    public TagAssignmentRepository(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    public Map<Long, List<Tag>> findTags(long memberId, Owner owner, Collection<Long> ownerIds) {
        if (ownerIds.isEmpty()) {
            return Map.of();
        }
        List<Tuple> rows = entityManager.createQuery("""
            select assignment.ownerId as ownerId, tag as tag
            from %s assignment join Tag tag on tag.id = assignment.tagId and tag.memberId = assignment.memberId
            where assignment.memberId = :memberId and assignment.ownerId in :ownerIds order by tag.id
            """.formatted(owner.entityName), Tuple.class)
            .setParameter("memberId", memberId).setParameter("ownerIds", ownerIds).getResultList();
        Map<Long, List<Tag>> byOwner = new HashMap<>();
        rows.forEach(row -> byOwner.computeIfAbsent(row.get("ownerId", Long.class), id -> new ArrayList<>())
            .add(row.get("tag", Tag.class)));
        return byOwner;
    }

    public List<Long> findTagIds(long memberId, Owner owner, long ownerId) {
        return entityManager.createQuery("""
            select a.tagId from %s a where a.memberId = :memberId and a.ownerId = :ownerId
            """.formatted(owner.entityName), Long.class)
            .setParameter("memberId", memberId)
            .setParameter("ownerId", ownerId)
            .getResultList();
    }

    public void remove(long memberId, Owner owner, long ownerId, Collection<Long> ids) {
        entityManager.createQuery("""
            delete from %s a where a.memberId = :memberId and a.ownerId = :ownerId and a.tagId in :ids
            """.formatted(owner.entityName))
            .setParameter("memberId", memberId)
            .setParameter("ownerId", ownerId)
            .setParameter("ids", ids)
            .executeUpdate();
    }

    public void add(long memberId, Owner owner, long ownerId, Collection<Long> ids) {
        ids.forEach(id -> entityManager.persist(owner.newAssignment.create(memberId, ownerId, id)));
    }

    @FunctionalInterface
    private interface AssignmentFactory {
        TagAssignment create(long memberId, long ownerId, long tagId);
    }

    public enum Owner {
        SCHEDULE(ScheduleEventTag.class, ScheduleEventTag::new),
        TASK(TaskTag.class, TaskTag::new),
        RULE(RoutineRuleTag.class, RoutineRuleTag::new);

        private final String entityName;
        private final AssignmentFactory newAssignment;

        Owner(Class<? extends TagAssignment> entityType, AssignmentFactory newAssignment) {
            this.entityName = entityType.getSimpleName();
            this.newAssignment = newAssignment;
        }
    }
}
