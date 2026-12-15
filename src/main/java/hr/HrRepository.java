package hr;

import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import hr.Requests.*;

@Repository
class HrRepository {
    private final JdbcClient db;
    HrRepository(JdbcClient db) { this.db = db; }

    record Account(int id, String hash, boolean admin) {}

    Optional<Account> account(String email) {
        return db.sql("SELECT id,hash,admin FROM employees WHERE email=?").param(email)
            .query((r,i) -> new Account(r.getInt("id"), r.getString("hash"), r.getBoolean("admin")))
            .optional();
    }

    boolean hasStaff() {
        return db.sql("SELECT COUNT(*) FROM employees").query(Integer.class).single() > 0;
    }

    void seed(String adminHash, String userHash) {
        db.sql("INSERT IGNORE INTO departments(name) VALUES ('경영지원'),('개발'),('디자인')").update();
        db.sql("""
            INSERT INTO employees(email,name,title,joined,department,hash,admin)
            VALUES ('admin@desk.local','김지안','팀장',CURDATE(),1,?,true),
                   ('user@desk.local','이서준','사원',CURDATE(),2,?,false)
            """).params(adminHash,userHash).update();
    }

    List<Map<String,Object>> staff(int scope, int me) {
        return db.sql("""
            SELECT id,name,title,email,CAST(joined AS CHAR) AS joined,department FROM employees
            WHERE ?=0 OR id=? ORDER BY id
            """).params(scope,me).query().listOfRows();
    }

    List<Map<String,Object>> times(int scope, int me, YearMonth month) {
        return db.sql("""
            SELECT employee,CAST(workday AS CHAR) AS workday,CAST(arrival AS CHAR) AS arrival,
                   CAST(departure AS CHAR) AS departure FROM attendance
            WHERE (?=0 OR employee=?) AND workday BETWEEN ? AND ?
            ORDER BY workday DESC
            """).params(scope,me,month.atDay(1),month.atEndOfMonth()).query().listOfRows();
    }

    List<Map<String,Object>> goals(int scope, int me, YearMonth month) {
        return db.sql("""
            SELECT * FROM goals WHERE (?=0 OR employee=?) AND period=? ORDER BY id DESC
            """).params(scope,me,month.toString()).query().listOfRows();
    }

    List<Map<String,Object>> departments() {
        return db.sql("SELECT * FROM departments ORDER BY id").query().listOfRows();
    }

    int department(Department d) {
        if (d.id()==null) return db.sql("INSERT INTO departments(name) VALUES (?)").param(d.name().strip()).update();
        return db.sql("UPDATE departments SET name=? WHERE id=?").params(d.name().strip(),d.id()).update();
    }

    int insertEmployee(Employee e, String hash) {
        return db.sql("""
            INSERT INTO employees(email,name,title,joined,department,hash) VALUES (?,?,?,?,?,?)
            """).params(e.email(),e.name().strip(),e.title().strip(),e.joined(),e.department(),hash).update();
    }

    int updateEmployee(Employee e) {
        return db.sql("""
            UPDATE employees SET email=?,name=?,title=?,joined=?,department=? WHERE id=?
            """).params(e.email(),e.name().strip(),e.title().strip(),e.joined(),e.department(),e.id()).update();
    }

    int arrive(int me, LocalDateTime t) {
        return db.sql("INSERT INTO attendance(employee,workday,arrival) VALUES (?,?,?)")
            .params(me,t.toLocalDate(),t.toLocalTime()).update();
    }

    int leave(int me, LocalDateTime t) {
        return db.sql("""
            UPDATE attendance SET departure=? WHERE employee=? AND workday=? AND departure IS NULL
            """).params(t.toLocalTime(),me,t.toLocalDate()).update();
    }

    int goal(int me, Goal g) {
        return db.sql("INSERT INTO goals(employee,period,title,detail) VALUES (?,?,?,?)")
            .params(me,g.period().toString(),g.title().strip(),g.detail().strip()).update();
    }

    int self(int me, int goal, Rating r) {
        return db.sql("""
            UPDATE goals SET progress=?,reflection=? WHERE id=? AND employee=? AND progress IS NULL
            """).params(r.value(),r.note(),goal,me).update();
    }

    int review(int me, int goal, Rating r) {
        return db.sql("""
            UPDATE goals SET score=?,feedback=?,reviewer=?
            WHERE id=? AND employee<>? AND progress IS NOT NULL AND score IS NULL
            """).params(r.value(),r.note(),me,goal,me).update();
    }
}
