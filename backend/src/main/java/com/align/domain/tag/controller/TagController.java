package com.align.domain.tag.controller;

import static com.align.common.web.PlannerHttpValues.text;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.align.domain.tag.dto.TagRequests.CreateRequest;
import com.align.domain.tag.dto.TagRequests.RenameRequest;
import com.align.domain.tag.dto.TagResponse;
import com.align.domain.tag.service.TagService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/tags")
public class TagController {

    private final TagService tags;

    public TagController(TagService tags) {
        this.tags = tags;
    }

    @GetMapping
    public List<TagResponse> findAll() {
        return tags.findAll();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TagResponse create(@RequestBody CreateRequest request) {
        return tags.create(text(request.name(), "태그 이름"));
    }

    @PatchMapping("/{id}")
    public TagResponse rename(@PathVariable("id") String id, @Valid @RequestBody RenameRequest request) {
        return tags.rename(TagRequestValues.id(id), text(request.name(), "태그 이름"), request.version());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") String id, @RequestParam("version") long version) {
        tags.delete(TagRequestValues.id(id), version);
    }
}
