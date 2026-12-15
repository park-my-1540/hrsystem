# 001 · 기술 구성 (채택)

프론트, 서버, SQL을 함께 학습하기 위해 React 18과 JSP를 같은 Spring Boot 서버에서 제공한다. JSP는 로그인과 초기 페이지, React는 업무 화면, Spring Security는 세션과 CSRF를 맡는다. Java 21, Maven, Spring JDBC, MariaDB를 사용한다. 초기 후보였던 MyBatis와 Gradle은 현재 사용하지 않는다.

단일 PC에서 재현할 수 있도록 실행용 DB와 테스트 DB를 분리한다. 운영 배포나 외부 인증 연동 전에는 계정 관리, 비밀 저장, 백업과 마이그레이션을 재검토한다.
