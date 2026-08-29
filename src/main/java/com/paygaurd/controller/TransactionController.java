package com.paygaurd.controller;

import com.paygaurd.dto.TransactionRequest;
import com.paygaurd.entity.Transaction;
import com.paygaurd.service.TransactionService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import com.paygaurd.security.UserPrincipal;
import java.util.List;

@RestController
@RequestMapping("/transactions")
public class TransactionController {

    private final TransactionService service;

    public TransactionController(
            TransactionService service) {

        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Transaction process(
            @Valid @RequestBody TransactionRequest request,
            @AuthenticationPrincipal UserPrincipal principal) {

        return service.process(request, principal.getUsername(), principal.isAdmin());
    }

    @GetMapping
    public List<Transaction> history(@AuthenticationPrincipal UserPrincipal principal) {
        return service.getTransactionsFor(principal.getUsername(), principal.isAdmin());
    }
}
