package com.align.domain.member.service;

import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.align.domain.member.dto.MemberResponse;
import com.align.domain.member.dto.SignUpRequest;
import com.align.domain.member.entity.Member;
import com.align.domain.member.entity.MemberCredentials;
import com.align.domain.member.repository.MemberRepository;
import com.align.infra.security.MemberPrincipal;

@Service
public class MemberService implements UserDetailsService {

    private final MemberRepository members;
    private final PasswordEncoder passwords;

    public MemberService(MemberRepository members, PasswordEncoder passwords) {
        this.members = members;
        this.passwords = passwords;
    }

    @Transactional
    public MemberResponse signUp(SignUpRequest request) {
        String loginId = MemberCredentials.normalizeLoginId(request.loginId());
        String name = MemberCredentials.normalizeName(request.name());
        MemberCredentials.validatePassword(request.password());
        Member member = new Member(loginId, name, passwords.encode(request.password()));
        try {
            members.saveAndFlush(member);
        } catch (DataIntegrityViolationException exception) {
            for (Throwable cause = exception.getCause(); cause != null; cause = cause.getCause()) {
                if (cause instanceof ConstraintViolationException violation && violation.getConstraintName() != null
                        && violation.getConstraintName().contains("uk_member_login_id")) {
                    throw new LoginIdConflictException();
                }
            }
            throw exception;
        }
        return new MemberResponse(member.getId(), member.getLoginId(), member.getName());
    }

    @Override
    @Transactional(readOnly = true)
    public MemberPrincipal loadUserByUsername(String username) {
        String loginId;
        try {
            loginId = MemberCredentials.normalizeLoginId(username);
        } catch (IllegalArgumentException exception) {
            throw new UsernameNotFoundException("아이디를 찾을 수 없습니다.");
        }
        Member member = members.findByLoginId(loginId)
            .orElseThrow(() -> new UsernameNotFoundException("아이디를 찾을 수 없습니다."));
        return new MemberPrincipal(member.getId(), member.getLoginId(), member.getName(), member.getPasswordHash(),
            member.isActive());
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void lockForScheduleShare(long memberId) {
        members.findForUpdate(memberId).orElseThrow(() -> new UsernameNotFoundException("회원을 찾을 수 없습니다."));
    }

    public static class LoginIdConflictException extends RuntimeException {
    }
}
