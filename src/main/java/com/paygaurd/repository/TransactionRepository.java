package com.paygaurd.repository;

import com.paygaurd.entity.Transaction;
import com.paygaurd.entity.TransactionStatus;
import com.paygaurd.entity.TransactionType;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface TransactionRepository
        extends JpaRepository<Transaction, Long> {

    List<Transaction> findBySourceAccountId(String accountId);

    List<Transaction> findBySourceAccountIdOrTargetAccountIdOrderByTimestampDesc(
            String sourceAccountId,
            String targetAccountId);

    List<Transaction> findByStatus(TransactionStatus status);

    List<Transaction> findByType(TransactionType type);

    List<Transaction> findByTimestampBetween(
            LocalDateTime start,
            LocalDateTime end);

    long countBySourceAccountIdAndTimestampAfter(
            String accountId,
            LocalDateTime time);
}
