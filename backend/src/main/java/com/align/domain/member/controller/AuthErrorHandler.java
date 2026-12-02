package com.align.domain.member.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import com.align.domain.member.service.MemberService.LoginIdConflictException;

@RestControllerAdvice(assignableTypes = AuthController.class)
public class AuthErrorHandler {

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ErrorResponse invalid(IllegalArgumentException exception) {
        return new ErrorResponse("INVALID_REQUEST", exception.getMessage());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ErrorResponse invalidBody() {
        return new ErrorResponse("INVALID_REQUEST", "가입 정보를 확인하세요.");
    }

    @ExceptionHandler(LoginIdConflictException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public ErrorResponse duplicate() {
        return new ErrorResponse("LOGIN_ID_CONFLICT", "이미 사용 중인 아이디입니다.");
    }

    public record ErrorResponse(String code, String message) {
    }
}
