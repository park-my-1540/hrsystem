import { monkey } from "./monkey.js";
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as pause } from "node:timers/promises";
import { chromium } from "playwright-core";
import { createWriteStream } from "node:fs";

const url = "http://127.0.0.1:" + process.env.SERVER_PORT;
test("HR Desk · MariaDB + Spring + Chrome", async (t) => {
  const log = createWriteStream(".tools/server.log");
  const server = spawn("mvn", ["-B", "spring-boot:run"], { detached: true });
  server.stdout.pipe(log, { end: false });
  server.stderr.pipe(log, { end: false });
  t.after(async () => {
    if (server.exitCode === null) {
      const stop = once(server, "exit");
      process.kill(-server.pid, "SIGTERM");
      await stop;
    }
    log.end();
  });
  for (let i = 0; i < 240; i++) {
    if (server.exitCode !== null || i === 239)
      throw Error("서버 실행 실패 .tools/server.log 확인");
    if (
      await fetch(url + "/login")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await pause(500);
  }
  // Prevent the test Chrome crash reporter from keeping the worker stderr pipe open on macOS.
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--disable-crashpad-for-testing"],
  });
  t.after(() => browser.close());
  const errors = [];
  const button = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const see = (p, s) => p.getByText(s, { exact: true }).first().waitFor();
  async function login(user, onPage) {
    const p = await browser.newPage({ viewport: { width: 1440, height: 940 } });
    p.setDefaultTimeout(6000);
    onPage?.(p);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url + "/login");
    await p.fill("[name=username]", user + "@desk.local");
    await p.fill(
      "[name=password]",
      user === "admin" ? process.env.ADMIN_PASSWORD : process.env.USER_PASSWORD,
    );
    await button(p, "로그인");
    await see(p, "대시보드");
    return p;
  }
  async function submit(p, data) {
    for (const [k, v] of Object.entries(data))
      await p.fill("[name=" + k + "]", v);
    await button(p, "저장");
    await p.getByRole("dialog").waitFor({ state: "hidden" });
  }
  const api = (p, path, data) =>
    p.evaluate(
      async ({ path, data }) => {
        const r = await fetch("/api/" + path, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-CSRF-TOKEN": document.querySelector("[name=csrf]").content,
          },
          body: JSON.stringify(data),
        });
        return r.status;
      },
      { path, data },
    );
  const read = (p) =>
    p.evaluate(async () =>
      (
        await fetch(
          "/api/desk?month=" + document.querySelector("[type=month]").value,
          { signal: AbortSignal.timeout(6000) },
        )
      ).json(),
    );
  await t.test("직원 암호로 관리자 로그인 차단", async () => {
    const p = await browser.newPage();
    p.setDefaultTimeout(6000);
    await p.goto(url + "/login");
    await p.fill("[name=username]", "admin@desk.local");
    await p.fill("[name=password]", process.env.USER_PASSWORD);
    await button(p, "로그인");
    await see(p, "이메일 또는 비밀번호를 확인하세요.");
    await p.close();
  });
  const admin = await login("admin"),
    user = await login("user");
  await t.test("직원 등록과 수정, 부서 관리, 일반 직원 접근 제한", async () => {
    assert.equal((await read(user)).staff.length, 1);
    assert.equal(await api(user, "admin/departments", { name: "금지" }), 403);
    await admin.getByText(/인사관리/).click();
    await button(admin, "부서 등록");
    await submit(admin, { name: "마케팅" });
    await admin.getByText(/마케팅 ✎/).click();
    await submit(admin, { name: "영업" });
    await button(admin, "직원 등록");
    await admin.selectOption("[name=department]", { label: "영업" });
    await submit(admin, {
      name: "윤하나",
      email: "new@desk.local",
      title: "사원",
      password: "example-password",
    });
    await see(admin, "윤하나");
    await admin
      .locator("tr")
      .filter({ hasText: "윤하나" })
      .getByRole("button")
      .click();
    await button(admin, "직원 수정");
    await submit(admin, { title: "과장" });
    await see(admin, "과장");
    await admin.reload();
    await see(admin, "3명");
    assert.equal(
      (await read(admin)).staff.find((e) => e.name === "윤하나").title,
      "과장",
    );
  });
  await t.test("출퇴근 저장 및 중복 차단", async () => {
    assert.equal(await api(user, "out", {}), 409);
    await button(user, "출근하기");
    await button(user, "퇴근하기");
    await see(user, "퇴근 완료");
    assert.equal(await api(user, "in", {}), 409);
    assert.equal(await api(user, "out", {}), 409);
    await user.reload();
    await see(user, "퇴근 완료");
    const { times } = await read(user);
    assert.equal(times.length, 1);
    await user.getByText(/근태관리/).click();
    const flags = [
      times[0].arrival > "09:00:00" ? "지각" : "",
      times[0].departure < "18:00:00" ? "조퇴" : "",
    ].filter(Boolean);
    await see(user, flags.join(" · ") || "정상");
  });
  await t.test("목표 등록, 자기평가, 관리자 평가와 통계 반영", async () => {
    await user.getByText(/성과 및 평가/).click();
    await button(user, "목표 등록");
    await submit(user, { title: "응답 시간 개선", detail: "처리 시간 단축" });
    await see(user, "응답 시간 개선");
    const g = (await read(user)).goals[0],
      rating = { value: 90, note: "좋아요" };
    assert.equal(
      await api(admin, "admin/goals/" + g.id + "/review", rating),
      409,
    );
    assert.equal(await api(admin, "goals/" + g.id + "/self", rating), 409);
    await button(user, "자기평가");
    await submit(user, { value: "85", note: "개선 완료" });
    await see(user, "자기평가 85% · 개선 완료");
    assert.equal(
      await api(user, "admin/goals/" + g.id + "/review", rating),
      403,
    );
    await admin.reload();
    await admin.getByText(/성과 및 평가/).click();
    await button(admin, "관리자 평가");
    await submit(admin, { value: "90", note: "좋아요" });
    await see(admin, "관리자 평가 90점 · 좋아요");
    assert.equal(
      await api(admin, "admin/goals/" + g.id + "/review", rating),
      409,
    );
    await user.reload();
    await see(user, "100%");
    await user.getByText(/성과 및 평가/).click();
    await see(user, "관리자 평가 90점 · 좋아요");
    await admin.reload();
    await see(admin, "100%");
    await admin.screenshot({ path: ".tools/dashboard.png" });
    await button(user, "로그아웃");
    await user.waitForURL(url + "/login");
    assert.deepEqual(errors, []);
  });
  await t.test("무작위 UI 조작", async () => {
    await monkey(login, read, url);
    assert.deepEqual(errors, []);
  });
});
