# 로컬 검증 절차

Node 20.16 이상을 사용한다. 현재 작업은 STEP-12.5로 시작한다. 검토자는 각자 evaluators의 역할 문서를 읽고 검토한 revision 전체와 구체적인 근거를 반환한다. 판정 기록은 해당 검토자가 직접 하거나 메인 에이전트가 실제 판정 그대로 전사한다. 자동 에이전트 호출이나 신원 인증은 제공하지 않는다.

1. npm run gate -- status 결과의 revision을 검토자에게 전달한다. 구현 완료 후 code-reviewer 승인까지 테스트를 실행하지 않는다.
2. 실제 승인 후 `npm run gate -- pass code-reviewer "근거" REVISION`으로 기록한다.
3. `npm test`가 G1~G4 검사와 빌드, 실제 MariaDB·Chrome 테스트를 실행한다. 실행 중인 승인과 완료 기록은 .tools/gate/events.jsonl에 남는다. 실패하면 다음 절차를 중단한다.
4. 성공하면 qa와 security가 각각 코드와 실행 로그를 검토한다. 같은 pass 명령에서 역할을 qa, security로 바꿔 기록한다. 마지막으로 코드 리뷰어가 final을 기록한다. 테스트를 다시 실행하면 QA 이후 판정도 다시 받는다.
5. `npm run verify`는 현재 내용과 판정, 최근 테스트 로그의 무결성을 확인한다. 테스트를 재실행하지 않는다. 완료 후 다음 코드 변경 전에 `npm run gate -- start STEP-13 "승인된 작업 범위"`처럼 새 고유 작업을 연다.

## 실패와 복구

실패한 실행은 원인 확인 전까지 pending으로 다음 검증을 막는다. 메인 에이전트는 실패나 거절마다 `npm run gate -- fail at.duplicate "단계, 증상과 시도 내용"`을 한 번 호출한다. 같은 원인은 코드 변경이나 판정자와 무관하게 같은 키로 분류한다. 같은 오류 3회 시 종료 코드 3으로 멈춘다. 사용자 결정을 받은 후에만 `npm run gate -- resume user "사용자의 명시적 결정 내용"`으로 새 시도 구간을 시작한다. 이전 기록은 보존한다. 비정상 종료 후 lock이 남으면 실행 중인 검사가 없는지 확인한 뒤 빈 잠금 폴더만 해제한다.

## 검사 범위

Evals는 specs의 조건, evals/cases.json의 필수 시나리오, gate.test.mjs의 규칙 검사와 세 검토자의 근거로 구성한다. pstack은 작업 방법을 제공한다. 행동 기반 테스트와 실동작 검증 원칙을 기본으로 적용하며 상태 전이 변경 시 statechart를 별도 실행한다. npm test가 스킬을 자동 호출하지 않는다.

루트에서 .tools, node_modules, target, .git, 생성된 src/main/resources/static을 제외하고 해시한다. 로그에는 가상 데이터만 사용한다. 같은 OS 계정에서 역할 키, 원인 분류, 사용자 결정은 신뢰 기반이다. 이 장부는 로컬 실수 방지용이며 독립 CI를 대신하지 않는다.

## INF-11 정적 검사

리뷰 승인 후 npm test가 npm run lint와 npm run test:architecture를 순서대로 실행한다. 둘 중 하나라도 실패하면 뒤의 하네스 검사와 업무 테스트가 중단된다. 전자는 ESLint 경고도 실패 처리하고 후자는 env.sh의 Java와 Maven으로 ArchUnit 검사를 실행한다. 두 명령을 개별 진단할 때도 정적 승인이 필요하다. 기준은 specs/guardrails.md와 docs/decisions/003-guardrails.md에 있다.
필수 MONKEY 시나리오는 tests/flow.test.js에서 tests/monkey.js를 호출한다. 실행 및 재현은 루트 README의 몽키 테스트 절을 참조한다.
