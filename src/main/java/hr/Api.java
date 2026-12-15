package hr;

import java.security.Principal;
import java.time.*;
import java.util.*;
import jakarta.validation.Valid;
import hr.Requests.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class Api {
    private final HrService service;
    Api(HrService service) { this.service = service; }

    private int id(Principal p) { return Integer.parseInt(p.getName()); }

    @ExceptionHandler({DataIntegrityViolationException.class,HrService.Conflict.class})
    @ResponseStatus(HttpStatus.CONFLICT)
    void conflict() {}

    @ExceptionHandler(HrService.InvalidPassword.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    void invalidPassword() {}

    @GetMapping("/desk")
    Map<String,Object> desk(Authentication p,@RequestParam YearMonth month) {
        boolean admin = p.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        return service.desk(id(p),admin,month);
    }

    @PostMapping("/admin/departments")
    void department(@Valid @RequestBody Department d) { service.department(d); }

    @PostMapping("/admin/staff")
    void employee(@Valid @RequestBody Employee e) { service.employee(e); }

    @PostMapping("/in")
    void arrive(Principal p) { service.arrive(id(p)); }

    @PostMapping("/out")
    void leave(Principal p) { service.leave(id(p)); }

    @PostMapping("/goals")
    void goal(Principal p,@Valid @RequestBody Goal g) { service.goal(id(p),g); }

    @PostMapping("/goals/{goal}/self")
    void self(Principal p,@PathVariable int goal,@Valid @RequestBody Rating r) { service.self(id(p),goal,r); }

    @PostMapping("/admin/goals/{goal}/review")
    void review(Principal p,@PathVariable int goal,@Valid @RequestBody Rating r) { service.review(id(p),goal,r); }
}
