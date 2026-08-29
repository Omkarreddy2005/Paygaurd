package com.paygaurd.controller;

import com.paygaurd.dto.*;
import com.paygaurd.service.AuthService;

import com.paygaurd.security.UserPrincipal;
import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService service;

    public AuthController(
            AuthService service) {

        this.service = service;
    }

    @PostMapping("/register")
    public String register(
            @Valid
            @RequestBody RegisterRequest request) {

        return service.register(request);
    }

    @PostMapping("/login")
    public AuthResponse login(
            @Valid
            @RequestBody LoginRequest request) {

        return service.login(request);
    }

    @GetMapping("/role")
    public ResponseEntity<?> getRole(@AuthenticationPrincipal UserPrincipal userPrincipal) {
        return ResponseEntity.ok(Collections.singletonMap("role", userPrincipal.getAuthorities().iterator().next().getAuthority().replace("ROLE_", "")));
    }
}