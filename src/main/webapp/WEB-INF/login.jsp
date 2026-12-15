<%@ page contentType="text/html;charset=UTF-8" %>
<!doctype html><html lang="ko"><head><title>로그인 · HR Desk</title><link rel="stylesheet" href="/main.css"></head>
<body class="login"><form method="post" action="/login" class="panel">
<strong>◩　HR Desk</strong><h1>로그인</h1>
<label>이메일<input type="email" name="username" autocomplete="username" required></label>
<label>비밀번호<input type="password" name="password" autocomplete="current-password" required></label>
<input type="hidden" name="_csrf" value="${_csrf.token}">
<p role="alert">${param.error != null ? '이메일 또는 비밀번호를 확인하세요.' : ''}</p>
<button>로그인</button></form></body></html>
