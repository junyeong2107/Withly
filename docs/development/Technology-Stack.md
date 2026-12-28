# 확정 기술 계열과 Phase 08 결정 사항

| 레이어 | 기준 |
|---|---|
| 백엔드 | Java 21, Spring Boot, Spring MVC REST, Spring Data JPA/Hibernate, Bean Validation, Jackson, Gradle Wrapper |
| 프론트엔드 | HTML5·CSS3·JavaScript·JSX, React, Vite, React Router, Zustand, Tailwind CSS, Fetch API. Node.js/npm은 프론트엔드 실행·빌드 도구 |
| 데이터 | MySQL 8.4 LTS, SQL, Flyway 마이그레이션, DBeaver 검증. H2를 사용하더라도 실제 MySQL 통합 검증을 대체할 수 없다. |
| 검증·관리 | JUnit, Spring Boot Test, 필요한 경우 Mockito, Git. 프론트엔드·브라우저 검증 도구는 Phase 08에 선정. GitHub와 Actions는 후속 등록·검증 단계에서 검토. |

초기 구조는 React → Spring REST → Java 서비스 → JPA → MySQL이다. 단일 Spring Boot 애플리케이션에서 도메인 모듈을 구분하고 Controller·Service·Repository·Entity·DTO 책임을 명확히 한다. 핵심 판단·비용·변경 적용은 Java 서비스 규칙이며 외부 AI 서버에 맡겨 결과를 확정하지 않는다. MySQL 관계 및 Java 탐색으로 직접 영향 구현 가능성을 먼저 검증한다.

Windows와 VS Code + Codex 기준이다. 정확한 Spring Boot, Gradle, Node/npm, React 계열 및 호환 패키지 버전, JDBC·MySQL 세부 구성, 포트·프로필과 개발/시험 DB 분리, ERD·REST 계약, 모듈 구조는 **Phase 08에서 공식 지원 범위와 실제 로컬 실행을 대조해 확정**한다. `backend/`와 `frontend/`의 단일 프로젝트 구성은 후보 구조이며 실제 로컬 파일을 확인한 후 정한다.

JSP/Servlet/JSTL 기반 별도 화면, HTMX·Redux 등 중복 체계와 Firebase·Oracle 대체 저장소, Redis·Kafka·Elasticsearch·Kubernetes·Neo4j·마이크로서비스·외부 AI 실행 프레임워크를 초기 기본 구성에 넣지 않는다. TypeScript, QueryDSL, Spring Security, Spring AI, LangChain4j, Docker, React Flow·Motion 라이브러리·시각화 도구는 실제 필요성과 유지비용을 평가한다. 공개·다중 사용자 환경에는 인증과 서버 측 소유권 검증이 선행돼야 한다. 유료 인프라·API·도메인·서비스는 사용자 승인 없이 생성·구매하지 않는다.

## Phase 08 잠금

[Spring Boot 4.0.10 지원표](https://docs.spring.io/spring-boot/4.0/system-requirements.html)에 따라 Java 21, Gradle 8.14.3을 유지한다. 초기 3.5.16에서 OSV에 남은 Spring 공지를 해소하기 위해 4.0.10으로 올리고 Jackson 3와 Flyway starter를 사용한다. Tomcat 코어와 EL, WebSocket을 11.0.30으로 맞췄다. Hibernate ORM 7.2.25.Final, Flyway 11.20.3(종료 보완), Connector/J 26.10.0, JUnit Jupiter 6.0.3. [Flyway MySQL](https://documentation.red-gate.com/flyway/reference/database-driver-reference/mysql) 모듈이 V1 관리, Hibernate는 validate만 수행한다.

Node 24.15.0에서 React 19.3.1, [React Router](https://reactrouter.com/start/declarative/installation) 8.5.5, [Zustand](https://zustand.docs.pmnd.rs/) 5.1.1, [Motion](https://motion.dev/docs/react-installation) 15.0.3, [Tailwind](https://tailwindcss.com/docs/installation/using-vite) 4.3.5, [Vite](https://vite.dev/guide/) 8.4.6, Playwright 1.66.1을 사용한다. npm ci와 Gradle lock으로 전이 버전까지 재현한다.

## Phase 08 종료 · Flyway 호환성 정정

[Redgate의 MySQL 검증 목록](https://documentation.red-gate.com/flyway/reference/database-driver-reference/mysql)은 5.7·8.0·9.4를 열거한다. MySQL 8.4는 별도 명시되지 않았다. Maven Central의 공식 소스 [11.14.1](https://repo.maven.apache.org/maven2/org/flywaydb/flyway-mysql/11.14.1/flyway-mysql-11.14.1-sources.jar)과 [11.20.3](https://repo.maven.apache.org/maven2/org/flywaydb/flyway-mysql/11.20.3/flyway-mysql-11.20.3-sources.jar)의 MySQLDatabase.ensureSupported에서 상한이 8.1에서 9.4로 올라갔다. [Boot 초기화 문서](https://docs.spring.io/spring-boot/4.0/how-to/data-initialization.html)와 [관리 버전 변경 주의점](https://docs.spring.io/spring-boot/gradle-plugin/managing-dependencies.html)을 대조했다. Boot 4.0.10과 MySQL 8.4 LTS를 고정하고 동일 주 버전의 core와 MySQL 모듈을 함께 11.20.3으로 지정했다. 변경을 되돌려 검토할 시점은 Boot BOM이 검증 상한을 반영한 버전을 관리할 때다. 실제 적용과 재시작 결과는 [종료 기록](../reports/Phase-08.md)을 따른다.
