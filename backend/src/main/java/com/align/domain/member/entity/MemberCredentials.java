package com.align.domain.member.entity;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.regex.Pattern;

public final class MemberCredentials {

    private static final Pattern LOGIN_ID = Pattern.compile("[A-Za-z0-9][A-Za-z0-9._-]{3,39}");

    private MemberCredentials() {
    }

    public static String normalizeLoginId(String value) {
        String loginId = value == null ? "" : value.strip();
        if (!LOGIN_ID.matcher(loginId).matches()) {
            throw new IllegalArgumentException("아이디는 영문 또는 숫자로 시작하는 4~40자로 입력하세요. 점, 밑줄, 하이픈도 사용할 수 있습니다.");
        }
        return loginId.toLowerCase(Locale.ROOT);
    }

    public static String normalizeName(String value) {
        String name = value == null ? "" : value.strip();
        if (name.isEmpty() || name.codePointCount(0, name.length()) > 80) {
            throw new IllegalArgumentException("이름은 1~80자로 입력하세요.");
        }
        return name;
    }

    public static void validatePassword(String password) {
        if (password == null || password.codePointCount(0, password.length()) < 12
                || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("비밀번호는 12자 이상, UTF-8 기준 72바이트 이하로 입력하세요.");
        }
    }
}
