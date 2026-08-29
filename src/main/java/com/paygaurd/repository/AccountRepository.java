package com.paygaurd.repository;

import com.paygaurd.entity.Account;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AccountRepository
        extends JpaRepository<Account, Long> {

    Optional<Account> findByAccountNumber(String accountNumber);

    Optional<Account> findByOwnerEmail(String ownerEmail);

    boolean existsByOwnerEmail(String ownerEmail);
}
