#!/bin/bash
set -eo pipefail
source env.sh
umask 077
mkdir -p .tools
root="$PWD/.tools/local"
if [[ "$1" == "test" ]]; then
  root=$(mktemp -d "$PWD/.tools/test.XXXXXX")
  export SERVER_PORT=18139 DB_PORT=33179
else
  export SERVER_PORT=8080 DB_PORT=33178
fi
mkdir -p "$root"
socket="$root/db.sock"
if [[ ! -d "$root/data/mysql" ]]; then
  mariadb-install-db --no-defaults --datadir="$root/data" --skip-test-db > "$root/init.log" 2>&1
fi
if [[ ! -f "$root/password" ]]; then openssl rand -hex 16 > "$root/password"; fi
export DB_PASS=$(cat "$root/password")
for role in admin user; do
  if [[ ! -f "$root/$role.login" ]]; then openssl rand -hex 16 > "$root/$role.login"; fi
done
export ADMIN_PASSWORD=$(cat "$root/admin.login")
export USER_PASSWORD=$(cat "$root/user.login")
mariadbd --no-defaults --datadir="$root/data" --socket="$socket" --port="$DB_PORT" --bind-address=127.0.0.1 --pid-file="$root/db.pid" > "$root/db.log" 2>&1 &
db=$!
cleanup(){
  kill "$db" 2>/dev/null || true
  wait "$db" || true
  if [[ "$root" == "$PWD"/.tools/test.?????? ]]; then rm -rf -- "$root"; fi
}
trap cleanup EXIT
for i in {1..100}; do
  kill -0 "$db" || { tail "$root/db.log"; exit 1; }
  if mariadb --no-defaults --socket="$socket" -e 'SELECT 1' >/dev/null 2>&1; then break; fi
  sleep .2
done
kill -0 "$db"
mariadb --no-defaults --socket="$socket" <<SQL
CREATE DATABASE IF NOT EXISTS desk CHARACTER SET utf8mb4;
CREATE USER IF NOT EXISTS 'desk'@'127.0.0.1' IDENTIFIED BY '$DB_PASS';
GRANT ALL ON desk.* TO 'desk'@'127.0.0.1';
SQL
if [[ "$1" == "test" ]]; then
  node --test tests/*.test.js
else
  echo "http://127.0.0.1:8080 · admin@desk.local / user@desk.local · 초기 암호 파일 .tools/local/{admin,user}.login"
  mvn spring-boot:run
fi
