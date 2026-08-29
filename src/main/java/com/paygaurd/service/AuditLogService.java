package com.paygaurd.service;

import com.paygaurd.entity.AuditLog;
import com.paygaurd.repository.AuditLogRepository;

import org.springframework.stereotype.Service;

@Service
public class AuditLogService {

    private final AuditLogRepository repository;

    public AuditLogService(
            AuditLogRepository repository) {

        this.repository = repository;
    }

    public void log(
            String username,
            String action) {

        AuditLog log = new AuditLog();

        log.setUsername(username);
        log.setAction(action);

        repository.save(log);
    }
}