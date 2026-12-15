import test from "node:test";
import assert from "node:assert/strict";
import { ESLint } from "eslint";

test("L1 UI 경계와 Hooks 위반 검출", async () => {
  const eslint = new ESLint();
  const [bad] = await eslint.lintText(
    "function Panel({ok}) { if (ok) useState(0); window.fetch('/'); return fetch('/'); }",
    { filePath: "ui/Panel.jsx" },
  );
  const rules = bad.messages.map((m) => m.ruleId);
  for (const name of [
    "react-hooks/rules-of-hooks",
    "no-undef",
    "no-unused-vars",
    "no-restricted-globals",
    "no-restricted-properties",
  ])
    assert(rules.includes(name), name);
  const [ok] = await eslint.lintText("export const read = () => fetch('/');", {
    filePath: "ui/api.js",
  });
  assert.deepEqual(ok.messages, []);
});
