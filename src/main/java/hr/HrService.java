package hr;

import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import hr.Requests.*;

@Service
class HrService {
    private final HrRepository repo;
    private final BCryptPasswordEncoder encoder;
    HrService(HrRepository repo, BCryptPasswordEncoder encoder) {
        this.repo = repo;
        this.encoder = encoder;
    }

    static class Conflict extends RuntimeException {}
    static class InvalidPassword extends RuntimeException {}

    private void changed(int rows) {
        if (rows != 1) throw new Conflict();
    }

    UserDetails account(String email) {
        var a = repo.account(email).orElseThrow(() -> new UsernameNotFoundException("unknown"));
        return User.withUsername(Integer.toString(a.id())).password(a.hash())
            .roles(a.admin() ? "ADMIN" : "USER").build();
    }

    void seed() {
        if (!repo.hasStaff()) {
            repo.seed(encoder.encode(Objects.requireNonNull(System.getenv("ADMIN_PASSWORD"))),
                      encoder.encode(Objects.requireNonNull(System.getenv("USER_PASSWORD"))));
        }
    }

    Map<String,Object> desk(int me, boolean admin, YearMonth month) {
        int scope = admin ? 0 : me;
        return Map.of("admin",admin,"me",me,"staff",repo.staff(scope,me),
            "times",repo.times(scope,me,month),"goals",repo.goals(scope,me,month),
            "departments",repo.departments(),"today",LocalDate.now(),"now",LocalTime.now());
    }

    void department(Department d) { changed(repo.department(d)); }

    void employee(Employee e) {
        if (e.id()!=null) {
            changed(repo.updateEmployee(e));
            return;
        }
        String password = e.password();
        if (password==null || password.isBlank() || password.length()<8 ||
            password.getBytes(StandardCharsets.UTF_8).length>72) throw new InvalidPassword();
        changed(repo.insertEmployee(e,encoder.encode(password)));
    }

    void arrive(int me) { changed(repo.arrive(me,LocalDateTime.now().withNano(0))); }
    void leave(int me) { changed(repo.leave(me,LocalDateTime.now().withNano(0))); }
    void goal(int me, Goal g) { changed(repo.goal(me,g)); }
    void self(int me, int goal, Rating r) { changed(repo.self(me,goal,r)); }
    void review(int me, int goal, Rating r) { changed(repo.review(me,goal,r)); }
}
