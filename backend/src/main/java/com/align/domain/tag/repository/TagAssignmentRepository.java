package com.align.domain.tag.repository;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.BiFunction;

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

    public Map<Long, List<Tag>> findTags(Owner owner, Collection<Long> ownerIds) {
        if (ownerIds.isEmpty()) {
            return Map.of();
        }
        List<Tuple> rows = entityManager.createQuery("""
            select assignment.ownerId as ownerId, tag as tag
            from %s assignment join Tag tag on tag.id = assignment.tagId
            where assignment.ownerId in :ownerIds order by tag.id
            """.formatted(owner.entityName), Tuple.class).setParameter("ownerIds", ownerIds).getResultList();
        Map<Long, List<Tag>> byOwner = new HashMap<>();
        rows.forEach(row -> byOwner.computeIfAbsent(row.get("ownerId", Long.class), id -> new ArrayList<>())
            .add(row.get("tag", Tag.class)));
        return byOwner;
    }

    public List<Long> findTagIds(Owner owner, long ownerId) {
        return entityManager.createQuery("select a.tagId from " + owner.entityName + " a where a.ownerId = :ownerId",
            Long.class).setParameter("ownerId", ownerId).getResultList();
    }

    public void remove(Owner owner, long ownerId, Collection<Long> ids) {
        entityManager.createQuery("delete from " + owner.entityName + " a where a.ownerId = :ownerId and a.tagId in :ids")
            .setParameter("ownerId", ownerId)
            .setParameter("ids", ids)
            .executeUpdate();
    }

    public void add(Owner owner, long ownerId, Collection<Long> ids) {
        ids.forEach(id -> entityManager.persist(owner.newAssignment.apply(ownerId, id)));
    }

    public enum Owner {
        SCHEDULE(ScheduleEventTag.class, ScheduleEventTag::new),
        TASK(TaskTag.class, TaskTag::new),
        RULE(RoutineRuleTag.class, RoutineRuleTag::new);

        private final String entityName;
        private final BiFunction<Long, Long, TagAssignment> newAssignment;

        Owner(Class<? extends TagAssignment> entityType, BiFunction<Long, Long, TagAssignment> newAssignment) {
            this.entityName = entityType.getSimpleName();
            this.newAssignment = newAssignment;
        }
    }
}
