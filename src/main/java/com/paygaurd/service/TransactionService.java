package com.paygaurd.service;

import com.paygaurd.dto.TransactionRequest;
import com.paygaurd.entity.*;
import com.paygaurd.exception.*;

import com.paygaurd.repository.*;

import org.springframework.stereotype.Service;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class TransactionService {

    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final FraudDetectionService fraudService;
    private final AuditLogService auditService;

    public TransactionService(
            AccountRepository accountRepository,
            TransactionRepository transactionRepository,
            FraudDetectionService fraudService,
            AuditLogService auditService) {

        this.accountRepository = accountRepository;
        this.transactionRepository = transactionRepository;
        this.fraudService = fraudService;
        this.auditService = auditService;
    }

    @Transactional
    public Transaction process(
            TransactionRequest request,
            String authenticatedEmail,
            boolean admin) {

        Account source =
                accountRepository
                        .findByAccountNumber(
                                request.getSourceAccountId())
                        .orElseThrow(
                                () ->
                                        new AccountNotFoundException(
                                                "Source account not found"));

        if (!admin && !authenticatedEmail.equalsIgnoreCase(source.getOwnerEmail())) {
            throw new AccessDeniedException("You can only transact from your own account");
        }

        if (source.getStatus() == AccountStatus.FROZEN) {
            throw new AccountFrozenException(
                    "Source account " + source.getAccountNumber() + " is frozen. Transactions are not allowed.");
        }

        if (fraudService.isHighAmount(
                request.getAmount())) {

            throw new FraudDetectedException(
                    "Transaction exceeds limit");
        }

        if (fraudService.tooManyTransactions(
                source.getAccountNumber())) {

            throw new FraudDetectedException(
                    "Too many transactions detected");
        }

        if (request.getType()
                == TransactionType.WITHDRAWAL) {

            withdrawal(source, request);
        }

        if (request.getType()
                == TransactionType.DEPOSIT) {

            deposit(source, request);
        }

        if (request.getType()
                == TransactionType.TRANSFER) {

            transfer(source, request);
        }

        Transaction transaction =
                new Transaction();

        transaction.setSourceAccountId(
                request.getSourceAccountId());

        transaction.setTargetAccountId(
                request.getTargetAccountId());

        transaction.setAmount(
                request.getAmount());

        transaction.setType(
                request.getType());

        transaction.setStatus(
                TransactionStatus.COMPLETED);

        auditService.log(
                authenticatedEmail,
                request.getType() + " on account " + source.getAccountNumber());

        return transactionRepository.save(
                transaction);
    }

    public List<Transaction> getTransactionsFor(String email, boolean admin) {
        if (admin) {
            return transactionRepository.findAll();
        }
        Account account = accountRepository.findByOwnerEmail(email.toLowerCase())
                .orElseThrow(() -> new AccountNotFoundException("No account has been assigned to this customer"));
        return transactionRepository.findBySourceAccountIdOrTargetAccountIdOrderByTimestampDesc(
                account.getAccountNumber(), account.getAccountNumber());
    }

    private void deposit(
            Account account,
            TransactionRequest request) {

        account.setBalance(
                account.getBalance()
                        .add(request.getAmount()));

        accountRepository.save(account);
    }

    private void withdrawal(
            Account account,
            TransactionRequest request) {

        if (account.getBalance()
                .compareTo(request.getAmount()) < 0) {

            throw new InsufficientBalanceException(
                    "Insufficient Balance");
        }

        account.setBalance(
                account.getBalance()
                        .subtract(request.getAmount()));

        accountRepository.save(account);
    }

    private void transfer(
            Account source,
            TransactionRequest request) {

        Account target =
                accountRepository
                        .findByAccountNumber(
                                request.getTargetAccountId())
                        .orElseThrow(
                                () ->
                                        new AccountNotFoundException(
                                                "Target account not found"));

        if (target.getStatus() == AccountStatus.FROZEN) {
            throw new AccountFrozenException(
                    "Target account " + target.getAccountNumber() + " is frozen. Transactions are not allowed.");
        }

        if (source.getAccountNumber()
                .equals(target.getAccountNumber())) {

            throw new SelfTransferException(
                    "Self transfer not allowed");
        }

        if (source.getBalance()
                .compareTo(request.getAmount()) < 0) {

            throw new InsufficientBalanceException(
                    "Insufficient Balance");
        }

        source.setBalance(
                source.getBalance()
                        .subtract(request.getAmount()));

        target.setBalance(
                target.getBalance()
                        .add(request.getAmount()));

        accountRepository.save(source);
        accountRepository.save(target);
    }
}
