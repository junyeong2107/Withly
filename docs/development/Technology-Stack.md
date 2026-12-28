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
