package com.align.domain.tag.dto;

import com.align.domain.tag.entity.Tag;

public record TagResponse(String id, String name, long version) {

    public static TagResponse from(Tag tag) {
        return new TagResponse(tag.getId().toString(), tag.getName(), tag.getVersion());
    }
}
