package com.align.domain.tag.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.align.domain.tag.entity.Tag;

import jakarta.persistence.LockModeType;

public interface TagRepository extends JpaRepository<Tag, Long> {

    List<Tag> findByMemberIdOrderByIdAsc(long memberId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select tag from Tag tag where tag.memberId = :memberId and tag.id = :id")
    Optional<Tag> findForUpdate(@Param("memberId") long memberId, @Param("id") long id);

    @Lock(LockModeType.PESSIMISTIC_READ)
    @Query("select tag from Tag tag where tag.memberId = :memberId and tag.id in :ids order by tag.id")
    List<Tag> findForShare(@Param("memberId") long memberId, @Param("ids") Collection<Long> ids);
}
