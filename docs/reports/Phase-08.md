# Phase 08 · 실행 기록

## 07 종료

비공개 원격과 로컬 main은 시작 시 1027d2eb7839bd53f3da6beb6eff7510e46b736b였다. 기존 잠금 기반 시험에서 Chrome 159.0.8154.113의 desktop, mobile, keyboard에서 T01·06·08, T02, T03·04·05·10, T09가 각각 통과했다. 결제일과 구간·월말, 두 번째 교체 대상, 공유 구독 및 소유 범위 추가 단언도 통과했다. [시험](../../prototypes/phase-07/check.cjs) · [승인 흐름](../design/user-flows/Phase-07.md) · [세부 기준](../design/design-system/Phase-07.md). 검수 중 재생성된 캡처 세 장을 원래 바이트로 돌려 작업 트리가 깨끗함을 확인했다. 06.5 원본 변경 없음. UTF-8 작업 폴더와 인덱스 각각 62개 통과. 다음은 환경과 모듈 경계 확정이다.

08.1~2 · 직전 ccd2dc5. Java 21.0.9, Gradle 8.14.3, Node 24.15.0, npm 11.12.1, Git 2.53.0. 로컬에서 MySQL 프로그램과 서비스를 찾지 못해 공식 8.4.10 LTS Windows ZIP을 프로젝트 .tmp 아래에서만 풀었다. 공급자 MD5 150f12262df6ac88d43862a0e683eb81 대조 후 mysqld 버전 확인. 다음은 계약 대조와 모듈 구현이다.

08.3~5 · Gradle Wrapper와 bootJar, Flyway V1 최초 적용 및 실제 개발 DB 두 목록 200 확인. Controller → Service → 같은 모듈 Repository로 호출한다. EnvironmentService가 AssetService.get을 사용한다. Receipts.once와 환경 행 잠금으로 재시도와 변경을 제어한다. 테스트 DB에서 잘못된 JSON과 목록 조건의 예외 매핑을 보완했다. 다음은 React 연동이다.

08.6 · 73ab746 이후 Vite 빌드 통과. 기존 scene2와 승인 토큰을 독립 번들에 넣었다. 08.7은 두 환경의 역할 보존과 연결 해제를 브라우저에서 확인한다.

08.7 · Chrome 1798467989340 실행에서 네트워크 요청 차단 후 재조회, Enter 등록, 두 환경에 독립 역할 지정, JVM과 Chrome을 모두 재기동한 뒤 390×844 모션 감소 화면에서 한 연결만 해제했다. 남은 역할과 원본 조회 성공. 다음은 잠금 재현과 복원이다.

08.8 · d099383 이후 JUnit 5개 재통과. 초기 잠금 99개 중 보안 공지가 있는 8개 좌표를 확인했다. 중간 패치 후 Spring 공지 7건이 남아 Boot 4로 변경했다. 별도 withly_restore_1798468069056 복원 결과 7개 표 전체 행이 원본과 일치했다. 다음은 빈 폴더 재현이다.
