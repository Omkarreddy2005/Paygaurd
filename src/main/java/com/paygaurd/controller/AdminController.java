package com.paygaurd.controller;

import com.paygaurd.entity.*;
import com.paygaurd.repository.*;
import com.paygaurd.service.AccountService;
import com.paygaurd.service.AuditLogService;
import com.paygaurd.exception.AccountNotFoundException;

import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/admin")
public class AdminController {

    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final UserRepository userRepository;
    private final AuditLogRepository auditLogRepository;
    private final AccountService accountService;
    private final AuditLogService auditLogService;

    public AdminController(
            AccountRepository accountRepository,
            TransactionRepository transactionRepository,
            UserRepository userRepository,
            AuditLogRepository auditLogRepository,
            AccountService accountService,
            AuditLogService auditLogService) {

        this.accountRepository = accountRepository;
        this.transactionRepository = transactionRepository;
        this.userRepository = userRepository;
        this.auditLogRepository = auditLogRepository;
        this.accountService = accountService;
        this.auditLogService = auditLogService;
    }

    @GetMapping("/users")
    public List<User> users() {
        return userRepository.findAll();
    }

    @GetMapping("/transactions")
    public List<Transaction> transactions() {
        return transactionRepository.findAll();
    }

    @GetMapping("/accounts")
    public List<Account> accounts() {
        return accountRepository.findAll();
    }

    @GetMapping("/audit-logs")
    public List<AuditLog> auditLogs() {
        return auditLogRepository.findAll();
    }

    @PostMapping("/accounts")
    public Account createAccount(@RequestBody Account account) {
        Account created = accountService.create(account);
        auditLogService.log("ADMIN", "Created account " + created.getAccountNumber());
        return created;
    }

    @DeleteMapping("/accounts/{accountNumber}")
    public String deleteAccount(@PathVariable String accountNumber) {
        accountService.deleteByAccountNumber(accountNumber);
        auditLogService.log("ADMIN", "Deleted account " + accountNumber);
        return "Account Deleted";
    }

    @PutMapping("/freeze/{accountNumber}")
    public String freeze(
            @PathVariable String accountNumber) {

        Account account =
                accountRepository
                        .findByAccountNumber(accountNumber)
                        .orElseThrow(() -> new AccountNotFoundException("Account not found"));

        account.setStatus(AccountStatus.FROZEN);

        accountRepository.save(account);
        auditLogService.log("ADMIN", "Froze account " + accountNumber);

        return "Account Frozen";
    }

    @PutMapping("/unfreeze/{accountNumber}")
    public String unfreeze(
            @PathVariable String accountNumber) {

        Account account =
                accountRepository
                        .findByAccountNumber(accountNumber)
                        .orElseThrow(() -> new AccountNotFoundException("Account not found"));

        account.setStatus(AccountStatus.ACTIVE);

        accountRepository.save(account);
        auditLogService.log("ADMIN", "Unfroze account " + accountNumber);

        return "Account Activated";
    }
}
