package com.align.domain.member.entity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatNoException;

import org.junit.jupiter.api.Test;

class MemberCredentialsTest {

    @Test
    void loginIdAcceptsOnlyAsciiBeforeApplyingLowercase() {
        assertThat(MemberCredentials.normalizeLoginId(" A._- ")).isEqualTo("a._-");
        assertThat(MemberCredentials.normalizeLoginId("X".repeat(40))).isEqualTo("x".repeat(40));
        for (String value : new String[]{null, "abc", "x".repeat(41), "_abc", "a b c", "Kabc", "아이디1"}) {
            assertThatIllegalArgumentException().isThrownBy(() -> MemberCredentials.normalizeLoginId(value));
        }
    }

    @Test
    void nameAndPasswordCountUnicodeCodePointsAndPasswordChecksEncodedLength() {
        String face = "😀";
        assertThat(MemberCredentials.normalizeName("  " + face.repeat(80) + "  ")).isEqualTo(face.repeat(80));
        assertThatIllegalArgumentException().isThrownBy(() -> MemberCredentials.normalizeName(face.repeat(81)));
        assertThatIllegalArgumentException().isThrownBy(() -> MemberCredentials.normalizeName("  "));
        assertThatIllegalArgumentException().isThrownBy(() -> MemberCredentials.validatePassword(face.repeat(11)));
        assertThatNoException().isThrownBy(() -> MemberCredentials.validatePassword(face.repeat(12)));
        assertThatNoException().isThrownBy(() -> MemberCredentials.validatePassword("한".repeat(24)));
        assertThatIllegalArgumentException().isThrownBy(() -> MemberCredentials.validatePassword("한".repeat(24) + "a"));
    }
}
