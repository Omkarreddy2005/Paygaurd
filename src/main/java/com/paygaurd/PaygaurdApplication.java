package com.paygaurd;

import com.paygaurd.entity.Role;
import com.paygaurd.entity.User;
import com.paygaurd.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.security.crypto.password.PasswordEncoder;

@SpringBootApplication
public class PaygaurdApplication {

	public static void main(String[] args) {
		SpringApplication.run(PaygaurdApplication.class, args);
	}

	@Bean
	public CommandLineRunner initAdmin(UserRepository userRepository, PasswordEncoder passwordEncoder) {
		return args -> {
			// Check if an admin user already exists
			if (!userRepository.findByEmail("admin@paygaurd.com").isPresent()) {
				User admin = new User();
				admin.setUsername("admin");
				admin.setEmail("admin@paygaurd.com");
				admin.setPassword(passwordEncoder.encode("admin123")); // Use a strong password in production
				admin.setRole(Role.ADMIN);
				userRepository.save(admin);
				System.out.println(">>> Created default ADMIN user with email 'admin@paygaurd.com' and password 'admin123'");
			}
		};
	}

}