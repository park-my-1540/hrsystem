import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

function option(name, fallback, max) {
  const n = Number(process.env[name] ?? fallback);
  assert(Number.isInteger(n) && n >= 1 && n <= max, name);
  return n;
}

function picker(seed) {
  let x = seed;
  return (values) => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return values[Math.floor(((x >>> 0) / 4294967296) * values.length)];
  };
}

const menus = ["대시보드", "인사관리", "근태관리", "성과 및 평가"];
const words = ["", "가", "홍길동", "  ", "0", "🔍", "'&<>", "가".repeat(101)];

// Only expose safe actions from the current screen to the random picker.
async function choices(p) {
  const dialog = p.getByRole("dialog");
  if (await dialog.isVisible()) {
    const title = await dialog.locator("h2").innerText();
    const list = ["닫기", "reload"];
    if (
      title === "인사카드" &&
      (await dialog.getByText("직원 수정").isVisible())
    )
      list.push("직원 수정");
    if (title === "목표 등록") list.push("goal", "goal", "empty", "edit");
    if (["직원 등록", "직원 수정", "부서 등록", "부서 수정"].includes(title))
      list.push("edit", "edit");
    if (["자기평가", "관리자 평가"].includes(title))
      list.push("number", "empty");
    return list;
  }
  const list = [...menus, "reload"];
  const title = await p.locator("main h1").innerText();
  if (title === "인사관리") list.push("search", "filter", "search");
  if (title === "근태관리") list.push("day");
  if (title !== "인사관리") list.push("month");
  const buttons = await p
    .locator("main button:visible:enabled")
    .allInnerTexts();
  for (const name of [
    "상세",
    "직원 등록",
    "부서 등록",
    "목표 등록",
    "자기평가",
    "관리자 평가",
    "출근하기",
    "퇴근하기",
  ]) {
    if (buttons.includes(name)) list.push(name, name);
  }
  return list;
}

async function act(p, step, pick, initial) {
  const { action, index } = step;
  const button = (name) => p.getByRole("button", { name, exact: true }).first();
  const dialog = p.getByRole("dialog");
  const value = (items) => (step.value = pick(items));
  const menu = menus.indexOf(action);
  if (menu >= 0) {
    await p.locator("aside > button").nth(menu).click();
    await p
      .getByRole("heading", { name: action, exact: true, level: 1 })
      .waitFor();
    return;
  }
  switch (action) {
    case "reload":
      await p.reload();
      break;
    case "edit":
      await dialog
        .locator("input[name=name],input[name=title]")
        .first()
        .fill(value(words));
      break;
    case "number":
      await dialog
        .locator("input[type=number]")
        .fill(value(["-1", "0", "100", "101"]));
      break;
    case "empty":
      await button("저장").click();
      assert(await dialog.isVisible(), "빈 양식 저장");
      break;
    case "search":
      await p.locator("[placeholder]").fill(value(words));
      break;
    case "filter": {
      const select = p.getByLabel("부서 필터");
      await select.selectOption({
        index: value(
          Array.from(
            { length: await select.locator("option").count() },
            (_, i) => i,
          ),
        ),
      });
      break;
    }
    case "day":
      await p
        .getByLabel("조회일")
        .fill(value(["", await p.getByLabel("조회일").getAttribute("min")]));
      break;
    case "month": {
      const m = p.getByLabel("조회 월");
      const next = (await m.inputValue()) === initial ? "2020-01" : initial;
      step.value = next;
      await Promise.all([
        p.waitForResponse((r) => r.url().endsWith("/api/desk?month=" + next)),
        m.fill(next),
      ]);
      break;
    }
    case "goal": {
      step.month = await p.getByLabel("조회 월").inputValue();
      const title = "무작위 목표 " + index;
      await dialog.locator("[name=title]").fill(title);
      await dialog.locator("textarea").fill("테스트");
      await button("저장").click();
      await dialog.waitFor({ state: "hidden" });
      await p.getByRole("heading", { name: title, exact: true }).waitFor();
      break;
    }
    case "출근하기":
    case "퇴근하기":
      await button(action).click();
      await button(action === "출근하기" ? "퇴근하기" : "퇴근 완료").waitFor();
      break;
    default:
      await button(action).click();
      if (action === "닫기") await dialog.waitFor({ state: "hidden" });
      else
        await dialog
          .getByRole("heading", {
            name: action === "상세" ? "인사카드" : action,
            exact: true,
          })
          .first()
          .waitFor();
  }
}

export async function monkey(login, read, url) {
  assert.equal(url, "http://127.0.0.1:18139");
  assert.equal(process.env.DB_PORT, "33179");
  const seed = option("MONKEY_SEED", randomInt(1, 2 ** 32), 0xffffffff);
  const count = option("MONKEY_STEPS", 250, 1000);
  const dir = ".tools/monkey/" + Date.now() + "-" + seed;
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  console.log("MONKEY_SEED=" + seed, "MONKEY_STEPS=" + count, dir);
  for (const role of ["admin", "user"]) {
    const pick = picker(role === "admin" ? seed : seed ^ 0x9e3779b9 || 1);
    const history = [],
      errors = [];
    const report = { role, seed, count, history, errors };
    const file = dir + "/" + role;
    const save = () =>
      writeFileSync(file + ".json", JSON.stringify(report, null, 2), {
        mode: 0o600,
      });
    let p;
    try {
      await login(role, (page) => {
        p = page;
        p.on("pageerror", (e) => errors.push(e.name));
        p.on("crash", () => errors.push("crash"));
        p.on("response", (r) => {
          if (r.status() >= 400)
            errors.push(r.status() + " " + new URL(r.url()).pathname);
        });
      });
      const initial = await p.getByLabel("조회 월").inputValue();
      const before = await read(p);
      for (let index = 1; index <= count; index++) {
        const step = { index, action: pick(await choices(p)) };
        history.push(step);
        await act(p, step, pick, initial);
        await p.locator("main h1").waitFor();
        assert.equal(p.url(), url + "/");
        assert.equal(await p.locator("[role=alert]").count(), 0, "앱 오류");
        assert.deepEqual(errors, []);
      }
      await p.reload();
      await p.locator("main h1").waitFor();
      const after = await read(p);
      assert.deepEqual(after.staff, before.staff);
      const arrivals = after.times.filter(
        (t) => t.employee === after.me && t.workday === after.today,
      );
      if (history.some((s) => s.action === "퇴근하기"))
        assert(arrivals[0]?.departure);
      for (const month of new Set(
        history.filter((s) => s.action === "goal").map((s) => s.month),
      )) {
        const data = await p.evaluate(
          async (m) =>
            (
              await fetch("/api/desk?month=" + m, {
                signal: AbortSignal.timeout(6000),
              })
            ).json(),
          month,
        );
        for (const action of history.filter(
          (s) => s.action === "goal" && s.month === month,
        )) {
          assert.equal(
            data.goals.filter(
              (g) =>
                g.employee === after.me &&
                g.title === "무작위 목표 " + action.index,
            ).length,
            1,
          );
        }
      }
      assert.equal(
        arrivals.length,
        history.some((s) => s.action === "출근하기")
          ? 1
          : before.times.filter(
              (t) => t.employee === before.me && t.workday === before.today,
            ).length,
      );
      assert.deepEqual(errors, []);
      report.passed = true;
      console.log(
        role,
        history.length,
        "actions",
        new Set(history.map((s) => s.action)).size,
        "types",
      );
    } catch (e) {
      report.passed = false;
      report.failure = { step: history.length, name: e.name };
      if (p)
        await p
          .screenshot({
            path: file + ".png",
            timeout: 3000,
            mask: [p.locator("input[type=password]")],
          })
          .catch(() => {});
      throw e;
    } finally {
      save();
      if (p) await p.context().close();
    }
  }
}
