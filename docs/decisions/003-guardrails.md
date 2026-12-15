# 003 · 의존성 경계와 정적 검사 (채택)

직접 SQL을 실행하던 두 컨트롤러의 JDBC를 HrRepository로 옮겼다. Api와 Desk는 HTTP·인증 설정, HrService는 업무 판단과 인증 정보 변환, HrRepository는 매개변수 SQL을 담당한다. 요청 레코드는 Requests에 공유한다. ArchUnit으로 hr 아래 컴파일된 클래스의 직접 의존성을 검사한다. 표준 Spring 애너테이션 기준이며 리플렉션과 간접 호출까지 증명하지 않는다.

브라우저 API 요청은 ui/api.js로 모은다. ESLint로 직접 fetch, 지정한 외부 경로 import, Hooks 순서와 JS 오류를 검사한다. 현재 Node 20.16, eslint-plugin-react 7 호환을 위해 지원 종료된 ESLint 9를 개발용으로 선택했다. Node와 JSX 플러그인을 함께 올릴 때 ESLint 10 이상으로 전환한다. 별도 시각적 회귀 비교는 이 결정에 포함하지 않는다.
