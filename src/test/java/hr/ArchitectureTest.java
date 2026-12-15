package hr;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Controller;
import org.springframework.stereotype.Repository;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.RestController;
import static org.junit.jupiter.api.Assertions.*;

class ArchitectureTest {
    private static boolean controller(JavaClass c) {
        return c.isAnnotatedWith(Controller.class) || c.isAnnotatedWith(RestController.class);
    }

    private static void check(JavaClasses classes) {
        for (var origin : classes) {
            boolean repo = origin.isAnnotatedWith(Repository.class);
            boolean service = origin.isAnnotatedWith(Service.class);
            for (var dep : origin.getDirectDependenciesFromSelf()) {
                var target = dep.getTargetClass();
                String pkg = target.getPackageName();
                boolean jdbc = pkg.equals("java.sql") || pkg.equals("javax.sql") ||
                    pkg.startsWith("org.springframework.jdbc") || pkg.startsWith("org.mariadb.jdbc");
                boolean web = controller(target) || pkg.startsWith("org.springframework.web") ||
                    pkg.startsWith("jakarta.servlet");
                assertFalse(!repo && jdbc, () -> "JDBC boundary: " + dep);
                assertFalse(controller(origin) && target.isAnnotatedWith(Repository.class),
                    () -> "Controller bypass: " + dep);
                assertFalse((repo || service) && web, () -> "Web dependency: " + dep);
                assertFalse(repo && target.isAnnotatedWith(Service.class),
                    () -> "Repository reversal: " + dep);
            }
        }
    }

    @Test void productionLayers() {
        var classes = new ClassFileImporter().withImportOption(new ImportOption.DoNotIncludeTests())
            .importPackages("hr");
        assertTrue(classes.contain(Api.class) && classes.contain(HrService.class)
            && classes.contain(HrRepository.class));
        check(classes);
    }

    @RestController static class Bypass { HrRepository repository; }
    @Service static class SqlLeak { JdbcClient client; }
    @Repository static class WebLeak { Api controller; }
    @Repository static class Reverse { HrService service; }

    private void rejects(Class<?> bad, String reason) {
        var classes = new ClassFileImporter().importClasses(bad, Api.class, HrService.class, HrRepository.class);
        var error = assertThrows(AssertionError.class, () -> check(classes));
        assertTrue(error.getMessage().startsWith(reason), error::getMessage);
    }

    @Test void controllerCannotSkipService() { rejects(Bypass.class, "Controller bypass"); }
    @Test void serviceCannotUseJdbc() { rejects(SqlLeak.class, "JDBC boundary"); }
    @Test void repositoryCannotUseWeb() { rejects(WebLeak.class, "Web dependency"); }
    @Test void repositoryCannotUseService() { rejects(Reverse.class, "Repository reversal"); }
}
