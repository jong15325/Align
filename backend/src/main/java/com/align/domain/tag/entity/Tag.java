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

    @Column(nullable = false, length = 16)
    private String color;

    @Version
    @Column(nullable = false)
    private long version;

    protected Tag() {
    }

    public Tag(long memberId, String name, String nameKey, String color) {
        this.memberId = memberId;
        update(name, nameKey, color);
    }

    public void update(String name, String nameKey, String color) {
        this.name = name;
        this.nameKey = nameKey;
        this.color = color;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getColor() {
        return color;
    }

    public long getVersion() {
        return version;
    }
}
