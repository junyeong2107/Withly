# 로컬 구조 · 06.5 초안

승인된 [기획](../planning/Phase05-Features-and-Policies.md)과 [독립 정보 구조](../design/Information-Architecture.md)를 입력으로 사용한다. docs/research는 조사 기록, design/references는 원본 근거, reviews는 대조·검수, user-flows와 design-system은 승인 후 구체화 영역이다. architecture/decisions에 경계 변경 이유·영향·대안과 승인 내용을 남긴다. database와 api는 개념과 계약, development는 개발 조건, testing은 시험 설계, reports는 단계 결과, portfolio는 검증된 사례를 담당한다.

prototypes/phase-06.5/concept-01~03은 각각 index.html과 src를 소유한다. shared/fixtures와 utilities에는 예시와 순수 계산만 둔다. 각 시안은 독립 HTML·CSS·JavaScript로 실행한다. 검수 도구는 시안 상위에 둔다. 정식 앱이 시안 코드를 import하지 않는다.

08 목표는 frontend의 package.json·잠금 파일·Vite 설정·index.html·public·src·tests, backend의 Gradle 빌드·설정·Wrapper와 src/main/java/com/withly, src/main/resources/application.yml 및 db/migration, src/test/java/com/withly다. scripts는 로컬 실행, tests/e2e는 양쪽 앱 통합, .github/workflows는 로컬 검증 재현용으로 예약했다. 설치·원격 실행은 단계별로 관리한다.
