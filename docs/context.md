# AI 작업 재개 안내

목표는 10~50인 사내 HR 흐름으로 풀스택 개발을 학습하는 것이다. PC 웹, VS Code, 한국 시간 기준이다. [기능 및 실행법](../README.md)과 [기준 명세](../specs/baseline.md)를 함께 확인한다.

- STEP 01~12는 완료했다. 휴가관리 STEP 09는 사용자 요청으로 제외했다. STEP 12.5 검증 환경에 INF-11 정적 검사를 추가했다. STEP 13~30은 후보로 남아 있다.
- 화면은 ui/main.jsx, JSP는 src/main/webapp/WEB-INF, 인증과 초기 계정은 src/main/java/hr/Desk.java, API는 Api.java, 업무 판단은 HrService.java, SQL은 HrRepository.java, 테이블은 src/main/resources/schema.sql에 있다.
- 현재 관리자와 직원 두 역할만 있다. 관리자 본인의 최종평가는 불가하다. 근태는 평일 09~18시 기준이고 별도 공휴일 달력은 없다.
- 실제 검사 진행은 npm run gate -- status와 .tools/gate/events.jsonl에서 확인한다. 이 파일이 없으면 승인도 없다. 새 대화에서 이전 PASS를 추정하지 않는다.
- 변경 이유는 [기술 결정](decisions/001-stack.md), [검증 결정](decisions/002-verification.md), [정적 검사 결정](decisions/003-guardrails.md)에 있다. 새 결정은 번호, 배경, 선택, 영향, 재검토 조건을 남긴다.
- [몽키 테스트](decisions/004-monkey.md)는 tests/monkey.js와 specs/monkey.md에서 관리한다.
- README에는 테스트 DB의 가상 직원만 표시한 docs/images/dashboard.png를 고정해 사용한다. 실행 환경 전체를 공유하지 않는다.
