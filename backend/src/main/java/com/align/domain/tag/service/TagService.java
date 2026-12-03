package com.align.domain.tag.service;

import java.text.Normalizer;
import java.text.Normalizer.Form;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.align.domain.schedule.entity.ScheduleEvent;
import com.align.domain.tag.dto.TagResponse;
import com.align.domain.tag.entity.Tag;
import com.align.domain.tag.repository.TagAssignmentRepository;
import com.align.domain.tag.repository.TagAssignmentRepository.Owner;
import com.align.domain.tag.repository.TagRepository;

@Service
public class TagService {

    private static final Set<String> COLORS = Set.of("blue", "teal", "green", "orange", "pink", "purple");

    private final TagRepository tags;
    private final TagAssignmentRepository assignments;

    public TagService(TagRepository tags, TagAssignmentRepository assignments) {
        this.tags = tags;
        this.assignments = assignments;
    }

    @Transactional(readOnly = true)
    public List<TagResponse> findAll(long memberId) {
        return tags.findByMemberIdOrderByIdAsc(memberId).stream().map(TagResponse::from).toList();
    }

    @Transactional
    public TagResponse create(long memberId, String requestedName, String requestedColor) {
        String name = displayName(requestedName);
        return persist(new Tag(memberId, name, nameKey(name), color(requestedColor, "teal")));
    }

    @Transactional
    public TagResponse update(long memberId, long id, String requestedName, String requestedColor, long version) {
        Tag tag = findAtVersionForUpdate(memberId, id, version);
        String name = displayName(requestedName);
        tag.update(name, nameKey(name), color(requestedColor, tag.getColor()));
        return persist(tag);
    }

    @Transactional
    public void delete(long memberId, long id, long version) {
        tags.delete(findAtVersionForUpdate(memberId, id, version));
        tags.flush();
    }

    @Transactional(readOnly = true)
    public Map<Long, List<TagResponse>> findTaskTags(long memberId, Collection<Long> taskIds) {
        return findAssignedTags(memberId, Owner.TASK, taskIds);
    }

    @Transactional(readOnly = true)
    public Map<Long, List<TagResponse>> findRoutineRuleTags(long memberId, Collection<Long> ruleIds) {
        return findAssignedTags(memberId, Owner.RULE, ruleIds);
    }

    @Transactional(readOnly = true)
    public Map<Long, List<TagResponse>> findScheduleTags(long memberId, Collection<ScheduleEvent> events) {
        List<Long> directIds = events.stream().filter(event -> !inheritsTags(event)).map(ScheduleEvent::getId).toList();
        List<Long> ruleIds = events.stream().filter(TagService::inheritsTags).map(ScheduleEvent::getRoutineRuleId)
            .distinct().toList();
        Map<Long, List<TagResponse>> directTags = findAssignedTags(memberId, Owner.SCHEDULE, directIds);
        Map<Long, List<TagResponse>> inheritedTags = findAssignedTags(memberId, Owner.RULE, ruleIds);
        Map<Long, List<TagResponse>> result = new HashMap<>();
        for (ScheduleEvent event : events) {
            List<TagResponse> assigned = inheritsTags(event)
                ? inheritedTags.getOrDefault(event.getRoutineRuleId(), List.of())
                : directTags.getOrDefault(event.getId(), List.of());
            result.put(event.getId(), assigned);
        }
        return result;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public boolean replaceTaskTags(long memberId, long taskId, List<Long> tagIds) {
        return replace(memberId, Owner.TASK, taskId, tagIds);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public boolean replaceScheduleTags(long memberId, long eventId, List<Long> tagIds) {
        return replace(memberId, Owner.SCHEDULE, eventId, tagIds);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void replaceRoutineRuleTags(long memberId, long ruleId, List<Long> tagIds) {
        replace(memberId, Owner.RULE, ruleId, tagIds);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void copyRoutineRuleTags(long memberId, long sourceRuleId, long newRuleId) {
        List<Long> ids = assignments.findTagIds(memberId, Owner.RULE, sourceRuleId);
        // A tag removed while the source is being copied stays removed.
        assignments.add(memberId, Owner.RULE, newRuleId, lockTagIds(memberId, ids));
    }

    private Map<Long, List<TagResponse>> findAssignedTags(long memberId, Owner owner, Collection<Long> ownerIds) {
        Map<Long, List<TagResponse>> result = new HashMap<>();
        assignments.findTags(memberId, owner, ownerIds).forEach((id, assigned) ->
            result.put(id, assigned.stream().map(TagResponse::from).toList()));
        return result;
    }

    private boolean replace(long memberId, Owner owner, long ownerId, List<Long> requestedIds) {
        List<Long> ids = validatedTagIds(requestedIds);
        List<Long> existingLocks = lockTagIds(memberId, ids);
        if (existingLocks.size() != ids.size()) {
            throw new TagValidationException("삭제되었거나 존재하지 않는 태그가 있습니다.");
        }

        List<Long> currentIds = assignments.findTagIds(memberId, owner, ownerId);
        var requested = new HashSet<>(ids);
        var current = new HashSet<>(currentIds);
        List<Long> removed = currentIds.stream().filter(id -> !requested.contains(id)).toList();
        List<Long> added = ids.stream().filter(id -> !current.contains(id)).toList();
        if (!removed.isEmpty()) {
            assignments.remove(memberId, owner, ownerId, removed);
        }
        if (!added.isEmpty()) {
            assignments.add(memberId, owner, ownerId, added);
        }
        return !removed.isEmpty() || !added.isEmpty();
    }

    private List<Long> lockTagIds(long memberId, List<Long> ids) {
        // Match tag deletion's row lock before making assignments with these IDs.
        return ids.isEmpty() ? List.of() : tags.findForShare(memberId, ids).stream().map(Tag::getId).toList();
    }

    private static List<Long> validatedTagIds(List<Long> ids) {
        if (ids.stream().anyMatch(id -> id == null || id <= 0)) {
            throw new TagValidationException("태그 ID는 양의 정수여야 합니다.");
        }
        return ids.stream().distinct().sorted().toList();
    }

    private static boolean inheritsTags(ScheduleEvent event) {
        return event.getRoutineRuleId() != null && !event.isTagsOverridden();
    }

    private Tag findAtVersionForUpdate(long memberId, long id, long version) {
        if (version < 0) {
            throw new TagValidationException("태그 버전은 0 이상의 정수여야 합니다.");
        }
        Tag tag = tags.findForUpdate(memberId, id).orElseThrow(TagNotFoundException::new);
        if (tag.getVersion() != version) {
            throw new TagVersionConflictException(tag.getVersion());
        }
        return tag;
    }

    private TagResponse persist(Tag tag) {
        try {
            return TagResponse.from(tags.saveAndFlush(tag));
        } catch (DataIntegrityViolationException exception) {
            for (Throwable cause = exception.getCause(); cause != null; cause = cause.getCause()) {
                if (cause instanceof ConstraintViolationException violation && violation.getConstraintName() != null
                        && violation.getConstraintName().contains("uk_tag_member_name_key")) {
                    throw new TagNameConflictException();
                }
            }
            throw exception;
        }
    }

    private static String color(String value, String fallback) {
        if (value == null) {
            return fallback;
        }
        if (!COLORS.contains(value)) {
            throw new TagValidationException("지원하지 않는 태그 색상입니다.");
        }
        return value;
    }

    private static String displayName(String value) {
        String name = value == null ? "" : stripSpace(value);
        if (name.isEmpty() || name.codePointCount(0, name.length()) > 40) {
            throw new TagValidationException("태그 이름은 1자 이상 40자 이하여야 합니다.");
        }
        return name;
    }

    private static String nameKey(String name) {
        String lowerCase = Normalizer.normalize(name, Form.NFKC).toLowerCase(Locale.ROOT);
        String key = stripSpace(Normalizer.normalize(lowerCase, Form.NFKC));
        if (key.isEmpty() || key.codePointCount(0, key.length()) > 128) {
            throw new TagValidationException("정규화 가능한 태그 이름을 입력하세요.");
        }
        return key;
    }

    private static String stripSpace(String value) {
        int start = 0;
        int end = value.length();
        while (start < end && isSpace(value.codePointAt(start))) {
            start += Character.charCount(value.codePointAt(start));
        }
        while (end > start && isSpace(value.codePointBefore(end))) {
            end -= Character.charCount(value.codePointBefore(end));
        }
        return value.substring(start, end);
    }

    private static boolean isSpace(int codePoint) {
        return Character.isWhitespace(codePoint) || Character.isSpaceChar(codePoint);
    }

    public static class TagValidationException extends RuntimeException {
        public TagValidationException(String message) {
            super(message);
        }
    }

    public static class TagNameConflictException extends RuntimeException {
    }

    public static class TagNotFoundException extends RuntimeException {
    }

    public static class TagVersionConflictException extends RuntimeException {
        private final long currentVersion;

        public TagVersionConflictException(long currentVersion) {
            this.currentVersion = currentVersion;
        }

        public long getCurrentVersion() {
            return currentVersion;
        }
    }
}
