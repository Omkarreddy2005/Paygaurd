package com.paygaurd.controller;

import com.paygaurd.entity.Account;
import com.paygaurd.service.AccountService;
import com.paygaurd.security.UserPrincipal;

import org.springframework.lang.NonNull;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/accounts")
public class AccountController {

    private final AccountService service;

    public AccountController(AccountService service) {
        this.service = service;
    }

    @PostMapping
    public Account create(
            @RequestBody @NonNull Account account) {

        return service.create(account);
    }

    @GetMapping
    public List<Account> getAll(@AuthenticationPrincipal UserPrincipal principal) {
        return principal.isAdmin()
                ? service.getAll()
                : List.of(service.getForCustomer(principal.getUsername()));
    }

    @GetMapping("/{id}")
    public Account getById(@PathVariable @NonNull Long id,
                           @AuthenticationPrincipal UserPrincipal principal) {
        Account account = service.getById(id);
        if (!principal.isAdmin() && !principal.getUsername().equalsIgnoreCase(account.getOwnerEmail())) {
            throw new org.springframework.security.access.AccessDeniedException("You can only view your own account");
        }
        return account;
    }
}
