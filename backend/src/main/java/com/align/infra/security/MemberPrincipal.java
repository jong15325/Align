package com.align.infra.security;

import java.util.List;

import org.springframework.security.core.userdetails.User;

public final class MemberPrincipal extends User {

    private final long memberId;
    private final String name;

    public MemberPrincipal(long memberId, String loginId, String name, String passwordHash, boolean active) {
        super(loginId, passwordHash, active, true, true, true, List.of());
        this.memberId = memberId;
        this.name = name;
    }

    public long memberId() {
        return memberId;
    }

    public String name() {
        return name;
    }
}
