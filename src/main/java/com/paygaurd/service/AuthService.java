package com.paygaurd.service;

import com.paygaurd.dto.*;
import com.paygaurd.entity.*;
import com.paygaurd.exception.InvalidCredentialsException;
import com.paygaurd.repository.UserRepository;
import com.paygaurd.security.JwtUtil;

import org.springframework.security.crypto.password.
        PasswordEncoder;

import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private final UserRepository repository;
    private final PasswordEncoder encoder;
    private final JwtUtil jwtUtil;

    public AuthService(
            UserRepository repository,
            PasswordEncoder encoder,
            JwtUtil jwtUtil) {

        this.repository = repository;
        this.encoder = encoder;
        this.jwtUtil = jwtUtil;
    }

    public String register(
            RegisterRequest request) {

        User user = new User();

        user.setUsername(
                request.getUsername().trim());

        user.setEmail(
                request.getEmail().trim().toLowerCase());

        user.setPassword(
                encoder.encode(
                        request.getPassword()));

        user.setRole(
                Role.CUSTOMER);

        repository.save(user);

        return "User Registered Successfully";
    }

    public AuthResponse login(
            LoginRequest request) {

        User user =
                repository.findByEmailAndRole(
                                request.getEmail().trim().toLowerCase(),
                                request.getRole())
                        .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

        if (!encoder.matches(
                request.getPassword(),
                user.getPassword())) {

            throw new InvalidCredentialsException(
                    "Invalid email or password");
        }

        String token =
                jwtUtil.generateToken(
                        user.getEmail());

        return new AuthResponse(token, user.getRole().name());
    }
}
