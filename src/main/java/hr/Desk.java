package hr;

import java.time.*;
import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@SpringBootApplication
@Controller
public class Desk {
    public static void main(String[] args) {
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Seoul"));
        SpringApplication.run(Desk.class,args);
    }

    @GetMapping("/login") String login(){return "login";}
    @GetMapping("/") String home(){return "home";}

    @Bean BCryptPasswordEncoder encoder(){return new BCryptPasswordEncoder();}

    @Bean SecurityFilterChain security(HttpSecurity http) throws Exception {
        return http.authorizeHttpRequests(a -> a
            .dispatcherTypeMatchers(jakarta.servlet.DispatcherType.FORWARD).permitAll()
            .requestMatchers("/login","/main.css","/error").permitAll()
            .requestMatchers("/api/admin/**").hasRole("ADMIN")
            .anyRequest().authenticated())
            .formLogin(f -> f.loginPage("/login").defaultSuccessUrl("/",true))
            .logout(l -> l.logoutSuccessUrl("/login"))
            .build();
    }

    @Bean UserDetailsService accounts(HrService service) {
        return service::account;
    }

    @Bean ApplicationRunner seed(HrService service) {
        return args -> service.seed();
    }
}
