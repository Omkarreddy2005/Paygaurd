package com.paygaurd.exception;

public class FraudDetectedException
        extends RuntimeException {

    public FraudDetectedException(
            String message) {

        super(message);
    }
}