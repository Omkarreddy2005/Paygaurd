package com.paygaurd.service;

import com.paygaurd.entity.Account;
import com.paygaurd.repository.AccountRepository;
import com.paygaurd.repository.UserRepository;
import com.paygaurd.entity.Role;
import com.paygaurd.exception.AccountNotFoundException;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class AccountService {

    private final AccountRepository repository;
    private final UserRepository userRepository;

    public AccountService(AccountRepository repository, UserRepository userRepository) {
        this.repository = repository;
        this.userRepository = userRepository;
    }

    public Account create(@NonNull Account account) {
        String ownerEmail = account.getOwnerEmail() == null
                ? ""
                : account.getOwnerEmail().trim().toLowerCase();

        if (ownerEmail.isBlank()) {
            throw new IllegalArgumentException("Owner email is required");
        }

        var owner = userRepository.findByEmail(ownerEmail)
                .orElseThrow(() -> new IllegalArgumentException("Customer does not exist"));

        if (owner.getRole() != Role.CUSTOMER) {
            throw new IllegalArgumentException("Accounts can only be assigned to customers");
        }

        if (repository.existsByOwnerEmail(ownerEmail)) {
            throw new IllegalStateException("This customer already has an account");
        }

        account.setOwnerEmail(ownerEmail);
        return repository.save(account);
    }

    public List<Account> getAll() {
        return repository.findAll();
    }

    public Account getById(@NonNull Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new AccountNotFoundException("Account not found"));
    }

    public Account getForCustomer(String email) {
        return repository.findByOwnerEmail(email.toLowerCase())
                .orElseThrow(() -> new AccountNotFoundException("No account has been assigned to this customer"));
    }

    public void deleteByAccountNumber(String accountNumber) {
        Account account = repository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new AccountNotFoundException("Account not found"));
        repository.delete(account);
    }
}
