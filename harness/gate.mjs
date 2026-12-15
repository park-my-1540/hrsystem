import fs from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import cases from "./evals/cases.json" with { type: "json" };

function requireThat(ok, msg) {
  if (!ok) throw Error(msg);
}
export function revision(root = ".") {
  const hash = createHash("sha256");
  const skip = new Set([
    ".tools",
    "node_modules",
    ".git",
    "target",
    "src/main/resources/static",
  ]);
  function walk(dir) {
    for (const name of fs.readdirSync(resolve(root, dir)).sort()) {
      const path = dir ? dir + "/" + name : name;
      if (skip.has(path)) continue;
      const full = resolve(root, path);
      const st = fs.lstatSync(full);
      if (st.isDirectory()) walk(path);
      else {
        requireThat(st.isFile(), "일반 파일만 허용 " + path);
        hash
          .update(JSON.stringify([path, st.mode, st.size]))
          .update(fs.readFileSync(full));
      }
    }
  }
  walk("");
  return hash.digest("hex");
}
export function state(events, rev) {
  let s = {
    task: "STEP-12.5",
    counts: Object.create(null),
    passes: [],
    revision: rev,
    blocked: false,
    pending: false,
  };
  for (const e of events) {
    if (e.kind === "start") {
      s.task = e.key;
      s.counts = Object.create(null);
      s.passes = [];
    }
    if (e.kind === "fail") {
      s.counts[e.key] = (s.counts[e.key] || 0) + 1;
      s.blocked = s.counts[e.key] >= 3;
      s.pending = false;
      s.passes = [];
    }
    if (e.kind === "resume") {
      s.blocked = false;
      s.counts = Object.create(null);
      s.passes = [];
    }
    if (e.kind === "running") {
      s.pending = true;
      s.passes = ["code-reviewer"];
    }
    if (e.kind === "test") s.pending = false;
    if (e.rev !== rev) s.passes = [];
    else if (["pass", "test"].includes(e.kind)) s.passes.push(e.key);
  }
  return s;
}
export function allow(s, cmd, key, proof, rev) {
  if (cmd === "status") return;
  requireThat(proof?.trim(), "근거 필요");
  if (cmd === "resume") {
    requireThat(key === "user", "사용자 결정만 허용");
    requireThat(s.blocked, "중단 상태가 아님");
    return;
  }
  requireThat(!s.blocked, "동일 오류 3회. 사용자 결정 필요");
  requireThat(
    !s.pending || cmd === "fail",
    "실패 또는 중단된 테스트 원인을 fail로 기록하세요",
  );
  if (cmd === "fail" || cmd === "start") {
    requireThat(
      /^[a-z0-9][a-z0-9._-]{1,79}$/i.test(key),
      "원인 또는 작업 키 확인",
    );
    if (cmd === "start")
      requireThat(
        s.passes.includes("final") && s.task !== key,
        "완료 후 다른 작업만 시작 가능",
      );
    return;
  }
  const has = (k) => s.passes.includes(k);
  if (cmd === "verify") {
    requireThat(has("final"), "최종 승인 미완료");
    return;
  }
  if (cmd === "run") {
    requireThat(has("code-reviewer"), "정적 리뷰 필요");
    return;
  }
  requireThat(cmd === "pass" && s.revision === rev, "명령 또는 revision 확인");
  requireThat(
    !has(key) &&
      (key === "code-reviewer" ||
        (["security", "qa"].includes(key) && has("test")) ||
        (key === "final" && has("qa") && has("security"))),
    "판정 순서나 역할 확인",
  );
}
export function evaluate(log, code) {
  const missing = Object.entries(cases)
    .filter(
      ([, name]) =>
        !log
          .split("\n")
          .some(
            (line) =>
              line.trim().match(/^ok \d+ - /) && line.endsWith(" - " + name),
          ),
    )
    .map(([id]) => id);
  return (
    code === 0 &&
    !missing.length &&
    ["fail", "skipped", "cancelled", "todo"].every(
      (k) =>
        log.includes("# " + k + " 0\n") &&
        !new RegExp("^# " + k + " [1-9]", "m").test(log),
    )
  );
}
function main() {
  const [cmd = "status", key = "", proof = "", expected] =
    process.argv.slice(2);
  const dir = ".tools/gate",
    journal = dir + "/events.jsonl";
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const lock = dir + "/lock";
  fs.mkdirSync(lock);
  try {
    const events = fs.existsSync(journal)
      ? fs
          .readFileSync(journal, "utf8")
          .trim()
          .split("\n")
          .filter(Boolean)
          .map((x) => JSON.parse(x))
      : [];
    const rev = revision();
    const current = () => state(events, rev);
    const record = (kind, key, proof) => {
      const event = {
        time: new Date().toISOString(),
        task: current().task,
        rev,
        kind,
        key,
        proof,
      };
      if (kind === "test")
        event.digest = createHash("sha256")
          .update(fs.readFileSync(proof))
          .digest("hex");
      fs.appendFileSync(journal, JSON.stringify(event) + "\n", { mode: 0o600 });
      events.push(event);
    };
    allow(
      current(),
      cmd,
      key,
      ["verify", "run"].includes(cmd) ? cmd : proof,
      expected,
    );
    if (cmd === "verify") {
      const last = events.findLast((e) => e.kind === "test");
      const body = fs.readFileSync(last.proof, "utf8");
      requireThat(
        evaluate(body, 0) &&
          createHash("sha256").update(body).digest("hex") === last.digest,
        "테스트 근거 변경",
      );
    }
    if (cmd === "run") {
      const log = dir + "/test-" + Date.now() + ".log";
      record("running", "test", log);
      const fd = fs.openSync(log, "wx", 0o600);
      const run = spawnSync("bash", ["harness/test.sh"], {
        stdio: ["ignore", fd, fd],
      });
      fs.closeSync(fd);
      const output = fs.readFileSync(log, "utf8");
      console.log(output, log);
      requireThat(
        evaluate(output, run.status) && rev === revision(),
        "테스트 실패 또는 코드 변경. 원인을 gate fail로 기록하세요",
      );
      record("test", "test", log);
    } else if (["pass", "fail", "resume", "start"].includes(cmd)) {
      if (cmd === "start")
        requireThat(!events.some((e) => e.task === key), "사용한 작업 키");
      record(cmd, key, proof);
    }
    console.log(current());
    if (current().blocked) {
      console.error("STOP · 사용자에게 원인과 시도 3건을 전달하세요");
      process.exitCode = 3;
    }
  } finally {
    fs.rmdirSync(lock);
  }
}
if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
