export const csrf = document.querySelector("[name=csrf]").content;

export function readDesk(m, signal) {
  return fetch("/api/desk?month=" + m, { signal });
}

export function post(path, body) {
  return fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": csrf },
    body: JSON.stringify(body),
  });
}
