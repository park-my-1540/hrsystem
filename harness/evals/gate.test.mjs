import test from "node:test";
import assert from "node:assert/strict";
import { state, allow, evaluate } from "../gate.mjs";
import cases from "./cases.json" with { type: "json" };
const event = (kind, key, rev = "a") => ({ kind, key, rev });
const reviewed = event("pass", "code-reviewer");
const tested = event("test", "test");
const qa = event("pass", "qa"),
  security = event("pass", "security");
const final = event("pass", "final");
test("G1 이전 승인 무효화", () => {
  assert.throws(() => allow(state([], "a"), "run", "", "run"));
  assert.throws(() => allow(state([reviewed], "b"), "run", "", "run"));
  assert.throws(() =>
    allow(state([], "b"), "pass", "code-reviewer", "근거", "a"),
  );
  allow(state([reviewed], "a"), "run", "", "run");
});
test("G2 필수 시나리오 누락, 오류, 건너뜀 차단", () => {
  const log =
    Object.values(cases)
      .map((n, i) => "ok " + i + " - " + n)
      .join("\n") + "\n# fail 0\n# skipped 0\n# cancelled 0\n# todo 0\n";
  assert(evaluate(log, 0));
  assert(!evaluate(log, 1));
  assert(!evaluate(log.replace(cases.HR, "기타"), 0));
  assert(!evaluate(log.replace("skipped 0", "skipped 1"), 0));
});
test("G3 독립 검토 순서와 완료 조건", () => {
  const check = (events, role) =>
    allow(state(events, "a"), "pass", role, "근거", "a");
  assert.throws(() => check([reviewed], "qa"));
  for (const role of [qa, security])
    assert.throws(() => check([reviewed, tested, role], "final"));
  check([reviewed, tested, qa, security], "final");
  assert.throws(() =>
    allow(state([reviewed, tested, qa, security], "a"), "verify", "", "verify"),
  );
  allow(
    state([reviewed, tested, qa, security, final], "a"),
    "verify",
    "",
    "verify",
  );
});
test("G4 원인별 누적 및 중단", () => {
  const failures = ["a", "b", "c"].map((r) => event("fail", "db.timeout", r));
  const s = state([...failures, event("fail", "other")].slice(0, 3), "d");
  assert.equal(s.blocked, true);
  assert.throws(() => allow(s, "pass", "code-reviewer", "근거", "d"));
  assert.throws(() => allow(s, "start", "other", "근거"));
  assert.throws(() => allow(s, "resume", "user", ""));
  assert.equal(
    state([failures[0], failures[1], event("fail", "other")], "c").blocked,
    false,
  );
  assert.throws(() =>
    allow(state([reviewed, event("running", "test")], "a"), "run", "", "run"),
  );
});
