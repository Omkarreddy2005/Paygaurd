package com.paygaurd.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.*;

import org.springframework.context.annotation.*;

@Configuration
public class SwaggerConfig {

    @Bean
    public OpenAPI openAPI() {

        return new OpenAPI()
                .info(
                        new Info()
                                .title("PayGuard API")
                                .description(
                                        "Secure Banking & Fraud Detection System")
                                .version("1.0")
                );
    }
}