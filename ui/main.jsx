import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./main.css";

import {csrf, readDesk, post} from "./api.js";
const current = () => new Date(Date.now() + 32400000).toISOString().slice(0, 7);
const menus = ["대시보드", "인사관리", "근태관리", "성과 및 평가"];
const icons = ["▦", "♙", "◷", "◎"];
const pct = (n, total) => (total ? Math.round((100 * n) / total) : 0);
const tag = (text) => (
  <span className={/지각|결근|조퇴/.test(text) ? "tag warn" : "tag"}>
    {text}
  </span>
);
function Table({ cols, rows }) {
  return (
    <table>
      <thead>
        <tr>
          {cols.map((c) => (
            <th key={c}>{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length ? (
          rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan={cols.length} className="empty">
              표시할 내역이 없습니다.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
function attendance(d, month) {
  const records = new Map(
    d.times.map((t) => [t.workday + "-" + t.employee, t]),
  );
  const rows = [];
  for (let i = 31; i > 0; i--) {
    const day = month + "-" + String(i).padStart(2, "0");
    if (day > d.today) continue;
    const date = new Date(day + "T00:00:00Z");
    if (date.getUTCDate() !== i) continue;
    for (const e of d.staff) {
      if (day < e.joined) continue;
      const t = records.get(day + "-" + e.id);
      if (!t && [0, 6].includes(date.getUTCDay())) continue;
      const flags = [];
      if (t?.arrival > "09:00:00") flags.push("지각");
      if (t?.departure && t.departure < "18:00:00") flags.push("조퇴");
      const status = t
        ? flags.join(" · ") || "정상"
        : day === d.today && d.now < "18:00:00"
          ? "미출근"
          : "결근";
      rows.push({ day, e, t, status });
    }
  }
  return rows;
}
function App() {
  const [page, go] = useState(0),
    [month, setMonth] = useState(current),
    [d, set] = useState(null);
  const [modal, open] = useState(null),
    [error, err] = useState(""),
    [busy, lock] = useState(false);
  const [q, search] = useState(""),
    [dept, filter] = useState(""),
    [day, date] = useState("");
  async function load(m, signal) {
    const r = await readDesk(m, signal);
    if (r.redirected) {
      location.assign("/login");
      return;
    }
    if (!r.ok) throw Error("데이터를 불러올 수 없습니다.");
    set(await r.json());
  }
  useEffect(() => {
    const c = new AbortController();
    set(null);
    date("");
    load(month, c.signal).catch((e) => {
      if (!c.signal.aborted) err(e.message);
    });
    return () => c.abort();
  }, [month]);
  async function save(path, body = {}) {
    lock(true);
    err("");
    try {
      const r = await post(path, body);
      if (r.redirected || r.status === 403) {
        location.assign("/login");
        return;
      }
      if (!r.ok)
        throw Error(
          r.status === 409
            ? "중복되거나 이미 처리된 항목입니다."
            : "입력값과 글자 수를 확인하세요.",
        );
      open(null);
      await load(month);
    } catch (e) {
      err(e.message);
    } finally {
      lock(false);
    }
  }
  if (!d) return <main>{error || "불러오는 중…"}</main>;
  const { admin, staff, departments, goals, me, today } = d;
  const person = (id) => staff.find((e) => e.id === id);
  const dep = (id) => departments.find((a) => a.id === id)?.name;
  const mine = d.times.find((t) => t.employee === me && t.workday === today);
  const rows = attendance(d, month),
    present = rows.filter((r) => r.t).length;
  const done = goals.filter((g) => g.score != null).length;
  const list = staff.filter(
    (e) =>
      (!dept || e.department === Number(dept)) && (e.name + e.email + e.id).includes(q),
  );
  function form(title, path, fields, data = {}, extra = {}) {
    err("");
    open({ title, path, fields, data, extra });
  }
  function employee(e = {}) {
    form(
      e.id ? "직원 수정" : "직원 등록",
      "admin/staff",
      [
        ["name", "이름"],
        ["email", "이메일", "email"],
        ["title", "직급"],
        ["department", "부서", "select"],
        ["joined", "입사일", "date"],
        ...(!e.id
          ? [["password", "초기 비밀번호 (8자 이상)", "password"]]
          : []),
      ],
      { joined: today, ...e },
      { id: e.id },
    );
  }
  function department(a = {}) {
    form(
      a.id ? "부서 수정" : "부서 등록",
      "admin/departments",
      [["name", "부서명"]],
      a,
      { id: a.id },
    );
  }
  const bar = (label, value, total, color) => (
    <div key={label} className="bar">
      <div>
        {label}
        <b>{value}</b>
      </div>
      <section>
        <div style={{ width: pct(value, total) + "%", background: color }} />
      </section>
    </div>
  );
  const clock = month === today.slice(0, 7) && (
    <button
      disabled={busy || !!mine?.departure}
      onClick={() => save(mine ? "out" : "in")}
    >
      {mine?.departure ? "퇴근 완료" : mine ? "퇴근하기" : "출근하기"}
    </button>
  );
  return (
    <>
      <aside>
        <strong>◩&#x3000;HR Desk</strong>
        <small>WORKSPACE</small>
        {menus.map((m, i) => (
          <button
            key={m}
            className={page === i ? "active" : ""}
            onClick={() => {
              go(i);
              err("");
            }}
          >
            {icons[i]}&#x3000;{m}
          </button>
        ))}
        <footer>
          {person(me).name} · {admin ? "관리자" : "직원"}
          <form method="post" action="/logout">
            <input type="hidden" name="_csrf" value={csrf} />
            <button>로그아웃</button>
          </form>
        </footer>
      </aside>
      <main>
        <header>
          <div>
            <small>
              {admin ? "전사 현황" : "내 업무"}&#x3000; /&#x3000; {today}
            </small>
            <h1>{menus[page]}</h1>
          </div>
          {page !== 1 && (
            <input
              aria-label="조회 월"
              type="month"
              value={month}
              disabled={busy}
              onChange={(e) => {
                if (/^\d{4}-\d\d$/.test(e.target.value))
                  setMonth(e.target.value);
              }}
            />
          )}
        </header>
        {!modal && error && <p role="alert">{error}</p>}
        {page === 0 && (
          <>
            <div className="cards">
              {[
                [
                  admin ? "현재 재직 인원" : "소속 부서",
                  admin ? staff.length + "명" : dep(person(me).department),
                ],
                ["월 누적 출근", present + "건"],
                [
                  "월 지각",
                  rows.filter((r) => r.status.includes("지각")).length + "건",
                ],
                ["평가 완료율", pct(done, goals.length) + "%"],
              ].map(([k, v]) => (
                <article key={k}>
                  {k}
                  <h2>{v}</h2>
                </article>
              ))}
            </div>
            <div className="grid">
              <article>
                <h3>부서별 인원</h3>
                {departments
                  .filter((a) => admin || a.id === person(me).department)
                  .map((a) =>
                    bar(
                      a.name,
                      staff.filter((e) => e.department === a.id).length,
                      staff.length,
                    ),
                  )}
              </article>
              <article>
                <h3>월간 평가 진행 현황</h3>
                {bar(
                  "자기평가 대기",
                  goals.filter((g) => g.progress == null).length,
                  goals.length,
                  "#94a5bb",
                )}
                {bar(
                  "관리자 평가 대기",
                  goals.filter((g) => g.progress != null && g.score == null)
                    .length,
                  goals.length,
                  "#ecab52",
                )}
                {bar("평가 완료", done, goals.length, "#119986")}
              </article>
            </div>
            <article>
              <header>
                <h3>최근 근태 기록</h3>
                {clock}
              </header>
              {timeTable(rows.filter((r) => r.t).slice(0, 5))}
            </article>
          </>
        )}
        {page === 1 && (
          <>
            <article>
              <header>
                <h3>부서 관리</h3>
                {admin && (
                  <button onClick={() => department()}>부서 등록</button>
                )}
              </header>
              {departments.map((a) => (
                <button
                  className="light"
                  key={a.id}
                  disabled={!admin}
                  onClick={() => department(a)}
                >
                  {a.name}
                  {admin ? " ✎" : ""}
                </button>
              ))}
            </article>
            <article>
              <header>
                <input
                  placeholder="이름, 이메일, 사번 검색"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
                <select
                  aria-label="부서 필터"
                  value={dept}
                  onChange={(e) => filter(e.target.value)}
                >
                  <option value="">전체 부서</option>
                  {departments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                {admin && <button onClick={() => employee()}>직원 등록</button>}
              </header>
              <Table
                cols={["사번", "이름", "부서", "직급", "이메일", "입사일", ""]}
                rows={list.map((e) => [
                  e.id,
                  e.name,
                  dep(e.department),
                  e.title,
                  e.email,
                  e.joined,
                  <button
                    className="light"
                    onClick={() => open({ title: "인사카드", card: e })}
                  >
                    상세
                  </button>,
                ])}
              />
            </article>
          </>
        )}
        {page === 2 && (
          <article>
            <header>
              <h3>근태 내역</h3>
              <input
                aria-label="조회일"
                type="date"
                value={day}
                onChange={(e) => date(e.target.value)}
                min={month + "-01"}
                max={today}
              />
              {clock}
            </header>
            {timeTable(rows.filter((r) => !day || r.day === day))}
          </article>
        )}
        {page === 3 && (
          <>
            <header>
              <h3>월간 목표 · {goals.length}건</h3>
              <button
                onClick={() =>
                  form(
                    "목표 등록",
                    "goals",
                    [
                      ["title", "목표명"],
                      ["detail", "목표 내용", "textarea"],
                    ],
                    {},
                    { period: month },
                  )
                }
              >
                목표 등록
              </button>
            </header>
            {!goals.length && (
              <article className="empty">
                이 달에 등록한 목표가 없습니다.
              </article>
            )}
            {goals.map((g) => (
              <article key={g.id}>
                <header>
                  <h3>{g.title}</h3>
                  {tag(person(g.employee).name)}
                </header>
                <p>{g.detail}</p>
                {g.progress != null ? (
                  <p>
                    자기평가 {g.progress}% · {g.reflection}
                  </p>
                ) : g.employee === me ? (
                  <button
                    onClick={() =>
                      form("자기평가", "goals/" + g.id + "/self", [
                        ["value", "달성률", "number"],
                        ["note", "자기평가 의견", "textarea"],
                      ])
                    }
                  >
                    자기평가
                  </button>
                ) : (
                  "자기평가 대기"
                )}
                {g.score != null ? (
                  <p>
                    관리자 평가 {g.score}점 · {g.feedback}
                  </p>
                ) : (
                  admin &&
                  g.employee !== me &&
                  g.progress != null && (
                    <button
                      onClick={() =>
                        form("관리자 평가", "admin/goals/" + g.id + "/review", [
                          ["value", "점수", "number"],
                          ["note", "피드백", "textarea"],
                        ])
                      }
                    >
                      관리자 평가
                    </button>
                  )
                )}
              </article>
            ))}
          </>
        )}
      </main>
      {modal && (
        <div className="shade">
          <form
            key={modal.title}
            role="dialog"
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              save(modal.path, {
                ...Object.fromEntries(new FormData(e.target)),
                ...modal.extra,
              });
            }}
          >
            <header>
              <h2>{modal.title}</h2>
              <button
                type="button"
                className="light"
                onClick={() => {
                  open(null);
                  err("");
                }}
              >
                닫기
              </button>
            </header>
            {modal.card ? (
              <>
                <h3>
                  {modal.card.name} · {modal.card.title}
                </h3>
                <p>
                  {dep(modal.card.department)} · 사번 {modal.card.id}
                </p>
                <p>{modal.card.email}</p>
                <p>입사일 {modal.card.joined}</p>
                {admin && (
                  <button type="button" onClick={() => employee(modal.card)}>
                    직원 수정
                  </button>
                )}
              </>
            ) : (
              <>
                {modal.fields.map(([k, label, type = "text"]) => (
                  <label key={k}>
                    {label}
                    {type === "select" ? (
                      <select name={k} defaultValue={modal.data[k]}>
                        {departments.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    ) : type === "textarea" ? (
                      <textarea name={k} required maxLength={500} />
                    ) : (
                      <input
                        type={type}
                        required
                        name={k}
                        defaultValue={modal.data[k]}
                        min={type === "number" ? 0 : undefined}
                        max={
                          type === "number"
                            ? 100
                            : type === "date"
                              ? today
                              : undefined
                        }
                        minLength={type === "password" ? 8 : undefined}
                      />
                    )}
                  </label>
                ))}
                {error && <p role="alert">{error}</p>}
                <button disabled={busy}>저장</button>
              </>
            )}
          </form>
        </div>
      )}
    </>
  );
}
function timeTable(rows) {
  return (
    <Table
      cols={["일자", "이름", "출근", "퇴근", "상태"]}
      rows={rows.map(({ day, e, t, status }) => [
        day,
        e.name,
        t?.arrival || "—",
        t?.departure || "—",
        tag(status),
      ])}
    />
  );
}
createRoot(document.getElementById("root")).render(<App />);
