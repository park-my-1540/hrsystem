# HR Desk

10~50명 규모를 가정한 PC 웹 학습 프로젝트. 가상 직원 정보만 사용한다. 운영 배포용 계정 관리, 공휴일 달력, 급여 및 휴가 기능은 포함하지 않는다.

![가상 직원 3명의 부서별 인원, 월간 평가 진행률과 최근 근태 기록을 보여 주는 관리자 대시보드](docs/images/dashboard.png)

## VS Code에서 실행

1. 이 폴더를 VS Code에서 연다. 현재 Mac에는 Node 20, Chrome, Homebrew MariaDB가 있고 .tools 안에 JDK 21, Maven 3.9.9가 준비돼 있다. 다른 Mac에서는 같은 도구를 설치하고 JAVA_HOME과 PATH를 설정한 후 `npm ci`를 실행한다.
2. 터미널에서 `npm start` 또는 작업 실행 메뉴의 **HR Desk 실행**을 선택한다. 서버가 시작되면 [HR Desk](http://127.0.0.1:8080)를 연다.
3. 첫 실행 후 터미널에서 `cat .tools/local/{admin,user}.login`으로 로컬 데모 계정의 초기 암호를 관리자, 직원 순서로 확인한다. 관리자는 admin@desk.local, 일반 직원은 user@desk.local이다. 새 직원은 등록한 이메일과 지정한 암호를 쓴다.
4. 종료는 Ctrl+C. .tools/local/data에 DB가 유지된다. .tools에는 암호와 데이터가 있어 공유하지 않는다.

수정 후에는 재실행한다. React는 esbuild로 번들링하고 Spring Boot가 JSP와 같은 주소에서 제공한다. JSP 폼과 API는 세션 및 CSRF 토큰을 사용한다. DB는 실행 중에만 127.0.0.1 포트 33178을 쓴다.

## 기능과 확인 기준

|메뉴|기능 1|기능 2|기능 3|
|---|---|---|---|
|인사관리|직원 등록 및 수정|이름·이메일·사번 검색과 인사카드|부서 등록·수정 및 부서 필터|
|근태관리|하루 한 번 출근 및 퇴근|월·일별 내역|지각·조퇴·결근 판정|
|성과 및 평가|선택한 월의 목표 등록|달성률과 의견 제출|다른 직원의 목표에 점수와 피드백 제출|
|대시보드|현재 소속 및 인원|월 출근·지각 건수|월 목표 중 평가 완료 비율|

직원은 본인 기록만 본다. 관리자는 전체 기록을 본다. 한국 시간 09시 이후 출근은 지각, 18시 이전 퇴근은 조퇴다. 입사일부터 평일 18시가 지나도록 기록이 없으면 결근으로 표시한다. 주말은 출근 기록이 있을 때만 표시한다. 화면은 월 변경이나 새로고침 시 다시 조회한다. 평가 점수와 달성률 범위는 0~100이다. 자기평가와 최종평가는 각 1회만 가능하다. 기본 관리자가 한 명이므로 관리자 본인 목표는 최종평가할 수 없다.

## 설계와 학습 순서

- STEP 01–04. 위 업무 규칙을 기준으로 좌측 메뉴, 상단 월 선택, 목록과 입력창으로 구성한다. departments 1:N employees, employees 1:N attendance, employees 1:N goals. 평가자도 employees를 참조한다. 출퇴근은 사번과 날짜를 묶어 중복을 막는다.
- STEP 05–06. env.sh와 run.sh로 환경을 마련하고 Desk.java와 WEB-INF/login.jsp에서 인증 과정을 확인한다.
- STEP 07–08. Api.java → HrService.java → HrRepository.java 순으로 POST /api/admin/departments, /api/admin/staff는 id 유무로 수정과 등록을 구분한다. /api/in, /api/out은 서버 시각을 사용한다.
- STEP 09. 휴가 기능은 요청에 따라 제외했다.
- STEP 10–11. POST /api/goals → /api/goals/{id}/self → /api/admin/goals/{id}/review 순으로 제출한다. GET /api/desk?month=YYYY-MM으로 권한별 데이터를 받아 ui/main.jsx에서 통계를 계산한다.
- STEP 12. 독립 리뷰 후 `npm test`를 실행한다. 포트 18139와 33179, 임시 MariaDB, 독립 Chrome 세션을 사용한다. 테스트가 종료되면 임시 DB를 정리한다. 서버 로그는 .tools/server.log, 화면은 .tools/dashboard.png에서 확인한다. 실패를 수정하면 다시 정적 리뷰 후 실행하고 결과도 별도 검토한다.

## AI 작업과 검증

[AGENTS.md](AGENTS.md)와 [검증 절차](harness/README.md)를 먼저 확인한다. npm test와 VS Code 통합 테스트는 현재 파일의 정적 리뷰가 필요하다. 최신 근거는 .tools/gate/events.jsonl과 해당 테스트 로그에 남는다. npm run verify는 최종 승인 여부를 확인한다.

### 몽키 테스트

정적 리뷰 후 `npm run test:monkey` 또는 `npm test`를 실행한다. 두 명령 모두 동일한 테스트 DB와 초기 조건을 재현하기 위해 전체 검증 절차를 실행한다. 기존 시나리오 다음에 관리자와 직원 각각 250회씩 화면 상태에 맞는 임의 동작을 선택한다. 한 동작은 목표 입력과 저장처럼 여러 클릭을 포함할 수 있다.

- 재현 예시 — `MONKEY_SEED=12345 MONKEY_STEPS=250 npm run test:monkey`
- 매번 기본 시드를 무작위로 정한다. 시드는 1~4294967295, 역할당 횟수는 1~1000이다. 같은 UI와 날짜, 브라우저 환경에서 동일한 선택 순서를 기대할 수 있다. 비동기 타이밍은 달라질 수 있다.
- .tools/monkey/실행시각-시드/ 아래 admin.json, user.json에 선택과 입력을 남긴다. 실패 시 해당 역할 화면을 PNG로 저장 시도한다. 앱 예외, HTTP 오류, 시간 초과, 빈 화면, 저장 불일치를 검사한다. 계정 변경은 하지 않는다.
