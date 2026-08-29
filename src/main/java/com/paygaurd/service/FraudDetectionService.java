package com.paygaurd.service;

import com.paygaurd.repository.TransactionRepository;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Service
public class FraudDetectionService {

    private final TransactionRepository repository;

    public FraudDetectionService(
            TransactionRepository repository) {

        this.repository = repository;
    }

    public boolean isHighAmount(
            BigDecimal amount) {

        return amount.compareTo(
                new BigDecimal("50000")) > 0;
    }

    public boolean tooManyTransactions(
            String accountId) {

        long count =
                repository
                        .countBySourceAccountIdAndTimestampAfter(
                                accountId,
                                LocalDateTime.now()
                                        .minusMinutes(1));

        return count >= 5;
    }
}