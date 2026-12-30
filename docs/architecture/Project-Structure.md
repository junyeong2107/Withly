# 로컬 구조 · 06.5 초안

승인된 [기획](../planning/Phase05-Features-and-Policies.md)과 [독립 정보 구조](../design/Information-Architecture.md)를 입력으로 사용한다. docs/research는 조사 기록, design/references는 원본 근거, reviews는 대조·검수, user-flows와 design-system은 승인 후 구체화 영역이다. architecture/decisions에 경계 변경 이유·영향·대안과 승인 내용을 남긴다. database와 api는 개념과 계약, development는 개발 조건, testing은 시험 설계, reports는 단계 결과, portfolio는 검증된 사례를 담당한다.

prototypes/phase-06.5/concept-01~03은 각각 index.html과 src를 소유한다. shared/fixtures와 utilities에는 예시와 순수 계산만 둔다. 각 시안은 독립 HTML·CSS·JavaScript로 실행한다. 검수 도구는 시안 상위에 둔다. 정식 앱이 시안 코드를 import하지 않는다.

08 목표는 frontend의 package.json·잠금 파일·Vite 설정·index.html·public·src·tests, backend의 Gradle 빌드·설정·Wrapper와 src/main/java/com/withly, src/main/resources/application.yml 및 db/migration, src/test/java/com/withly다. scripts는 로컬 실행, tests/e2e는 양쪽 앱 통합, .github/workflows는 로컬 검증 재현용으로 예약했다. 설치·원격 실행은 단계별로 관리한다.

## 08.1~2 · 확정

사용자가 기존 기능 경계와 정식 루트를 승인했다. 통합 프로토타입과 정식 프로젝트는 승인 명세와 숲 이미지의 바이트만 인계한다. 정식 앱은 frontend/src/{app,pages,features,shared}, 기능별 Spring Boot는 backend/src/{main,test}의 com.withly다. 워크스페이스별 FK가 필요해 전역 버전과 임시 직렬 번호를 이전하지 않는다. 기존 module 호출 방향을 유지한다. 비용·이력·카탈로그·계획은 09의 구현 시점에 만든다. 대안인 별도 서버 분할은 이번 단일 DB 트랜잭션의 부담을 키우므로 보류했다.

## 09.1 · 승인된 catalog 경계 사용

com.withly.catalog 안에서 CatalogController가 HTTP의 질의·헤더를 다루고 CatalogService가 읽기 전용 트랜잭션에서 유형, 노출 가능 표본과 근거를 Item·Source·Category로 변환한다. CatalogRepository는 단건·페이지 조회만 선언한다. CatalogItem은 수정 추적을 비활성화한 영속 개체다. V2는 catalog_item 하나만 만든다. 기존 계획의 서비스·테이블을 앞당기지 않는다. [호출 방향](Dependency-Map.md) · [실행 근거](../reports/Phase-09.1.md)

## 09.1 · 확장 위치

카탈로그만 페이지와 기존 features에 나눴다. URL 계산을 컴포넌트 없이 시험할 수 있다. 하위 페이지·기능의 계층과 각 책임은 [의존 지도](Dependency-Map.md), 역참조·재시도 검수는 [개발 근거](../reports/Catalog-Discovery.md)에서 확인한다. 별도의 UI 패키지와 업무 모듈을 도입하지 않는다.
