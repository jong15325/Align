package com.align.domain.tag.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

@Entity
@Table(name = "tag")
public class Tag {

    @Column(name = "member_id", nullable = false, updatable = false)
    private long memberId;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 40)
    private String name;

    @Column(name = "name_key", nullable = false, length = 128)
    private String nameKey;

    @Version
    @Column(nullable = false)
    private long version;

    protected Tag() {
    }

    public Tag(long memberId, String name, String nameKey) {
        this.memberId = memberId;
        rename(name, nameKey);
    }

    public void rename(String name, String nameKey) {
        this.name = name;
        this.nameKey = nameKey;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public long getVersion() {
        return version;
    }
}
