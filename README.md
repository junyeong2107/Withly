# Withly-Codex-Handover

## 현재 기준 · Phase 09.1

[Phase 08 최종 CI](https://github.com/junyeong2107/Withly/actions/runs/52327114410)가 비공개 main 31b9f1f에서 성공하여 08을 종료했다. 사용자가 승인한 09.1은 F03 카탈로그 읽기 전용 탐색까지다. 09.2와 원격 푸시는 별도 승인 대기다. [08 종료 기록](docs/reports/Phase-08.md)과 [09.1 로컬 검증](docs/reports/Phase-09.1.md)을 우선한다. 이전 단계 표기는 당시 기록이다.


ChatGPT Work 종료 후 Windows의 로컬 Withly 프로젝트를 위한 인계본입니다. 승인된 기획과 시각 디자인에 독립적인 요구사항을 담았습니다.

## 적용 순서

1. 압축을 별도 폴더에 풉니다.
2. VS Code에서 `C:\Users\junye\IdeaProjects\Withly`를 엽니다. 기존 파일을 확인하고 `AGENTS.md`와 문서를 필요한 경로에 병합합니다.
3. [HANDOVER.md](HANDOVER.md), [ROADMAP.md](ROADMAP.md), [Phase 05 승인 명세](docs/planning/Phase05-Features-and-Policies.md)를 먼저 읽습니다. 현재 시작 단계는 **미완료 Phase 06**입니다. 로컬 기술 설계와 구현은 선행 승인에 따라 Phase 08·09로 이어집니다.

## 전체 파일 목록

| 경로 | 파일 |
|---|---|
| 루트 | `AGENTS.md`, `README.md`, `ROADMAP.md`, `HANDOVER.md` |
| `docs/planning/` | `Phase00-Project-Direction.md`, `Phase01-Service-Research.md`, `Phase01.1-Research-Verification.md`, `Phase02-Idea-Integration.md`, `Phase03-User-Requirements.md`, `Phase04-Service-Strategy.md`, `Phase05-Features-and-Policies.md` |
| `docs/design/` | `Information-Architecture.md`, `Design-Requirements.md`, `Reference-Priority.md`, `Rejected-Design-Restrictions.md` |
| `docs/development/` | `Technology-Stack.md`, `Development-Requirements.md`, `Acceptance-Criteria.md`, `Instruction-Compliance-Checklist.md` |

총 **19개 Markdown**입니다. 공식 참고 규칙은 `AGENTS.md`, `HANDOVER.md`, `docs/design/Design-Requirements.md`, `docs/design/Reference-Priority.md`에 동일하게 들어 있습니다. [검수 기록](docs/development/Instruction-Compliance-Checklist.md)에서 실제 대조 범위와 확인하지 못한 항목을 확인할 수 있습니다.


## 로컬 개발 현황

위 목록은 최초 인계 시점 기준이다. 현재 단계와 증거는 [변경 이력](CHANGELOG.md), 구현 경계는 [구조 초안](docs/architecture/Project-Structure.md), 진행 조건은 [로드맵](ROADMAP.md)을 따른다.


## Phase 06.5 · 로컬 시안 실행

[시안 3개 열기와 녹화 비교](docs/design/reviews/REVIEW.md) · [적용 근거](docs/design/references/REFERENCE-MAP.md) · [검수 결과와 재실행](docs/reports/Phase-06.5.md). 숲 독서 공간 01안을 채택했다.


[브라우저에서 시안과 녹화 한 번에 보기](docs/design/reviews/index.html)

## 사용자 결정 · 01안 채택

숲이 보이는 독서 공간으로 시작하는 [01안](prototypes/phase-06.5/concept-01/index.html)을 Withly의 디자인 방향으로 채택했다. 02·03은 검토 기록으로 보존한다. 나머지 UI·UX 수정과 Phase 07 흐름 검증은 후속 작업으로 남겼다.

## 현재 기준 · Phase 06.5 종료와 07 진입 승인

숲이 보이는 독서 공간과 ‘책을 읽는 시간’을 유지하는 01 레트로 픽셀 방향이 승인되어 Phase 06.5를 종료하고 Phase 07 통합 프로토타입 제작과 검증에 진입한다. 출시 디자인은 향후 사용자 요청에 따라 수정한다. 02의 자산 재사용과 03의 조건 비교 동작만 검토한다. 06~06.4는 계속 제외한다. 비공개 GitHub main의 인계 기준은 52b97f9다. React·Spring Boot 정식 앱, REST 실행과 MySQL 연동은 아직 없으며 실기기와 실사용자 검증은 남았다. 기존 기록과 충돌할 때 이 승인 내역을 우선한다.

## Phase 07 · 검토 요청

프로토타입은 Chrome에서 파일을 직접 열어 실행할 수 있다. 새로고침하면 가상 자료가 사라진다. 자동 시험은 prototypes/phase-07에서 npm ci --ignore-scripts 후 npm test로 재현한다. 의존성 설치가 필요한 대상은 검수용 코드다.

[실행](prototypes/phase-07/index.html) · [데스크톱과 모바일 기록](docs/design/reviews/phase-07/index.html) · [보고서](docs/reports/Phase-07.md)

## Phase 07 종료 · Phase 08 진입 승인

사용자가 통합 흐름과 상세 화면 기준을 승인했다. 숲과 책 제목, 레트로 픽셀 표현은 개발 기준이며 이후 요청에 따라 고칠 수 있다. 07은 독립 예시로 보존한다. 08은 보유 자산과 두 환경의 역할 연결·해제·보존을 실제 저장소에서 검증한다. 09는 별도 승인 대상이다. 이번 작업의 원격 푸시·병합은 제외한다. [검증과 재개점](docs/reports/Phase-08.md)

## Phase 09.1 · 카탈로그 실행

아래 명령으로 서버와 웹을 실행한 뒤 [/catalog](http://127.0.0.1:5173/catalog)를 연다. 개인 작업 공간에 등록한 자산이 없어도 검색할 수 있다. 유형을 고르거나 이름·모델을 입력하고 상세에서 확인된 조건, 확인일, 출처 및 누락을 확인한다. 같은 이름인 독서등 두 판본은 SL-2와 SL-3으로 구분할 수 있다. 자체 가상 표본 5건이며 실재 상품 정보나 실제 보유 기록으로 사용할 수 없다.

Gradle test는 전용 시험 스키마를 사용한다. 서버를 처음 실행하면 Flyway가 기존 V1에 V2를 더한다. 개발 DB 이관 전에는 백업과 별도 스키마 복원 검사를 거친다. 기존 통합 시험 명령은 8개 작업에 카탈로그 읽기 3개를 포함한다. [계약과 경계](docs/api/API-Conventions.md) · [검증 증거](docs/reports/Phase-09.1.md)

## 로컬 실행 · 공통

Java 21, Node 24, Chrome, MySQL 8.4가 필요하다. [버전](docs/development/Technology-Stack.md)과 [실행 증거](docs/reports/Phase-08.md)를 참고한다. 테스트 전용 데이터는 실행별로 누적된다.

1. 전용 인스턴스에 withly_dev와 withly_test를 utf8mb4로 생성한다. 이 두 스키마에만 DDL·DML 권한이 있는 계정을 준비한다. 포트와 계정은 WITHLY_DB_PORT, WITHLY_DB_USER, WITHLY_DB_PASSWORD 환경 변수로 전달한다. Windows에서는 새 작업 폴더의 .tmp/phase08/mysql-8.4.10-winx64에 공식 압축판을 풀고 루트에서 scripts/phase08-db.ps1을 실행하면 33847 전용 인스턴스와 현재 셸 변수가 준비된다. 이미 실행 중이면 아래 PowerShell을 사용한다.

~~~powershell
$env:WITHLY_DB_PORT='33847'
$env:WITHLY_DB_USER='withly_local'
$env:WITHLY_DB_PASSWORD=(Get-Content -Encoding ascii .tmp/phase08/local.key).Trim()
~~~

2. 루트에서 아래 명령으로 검사한다. Windows는 bash gradlew 대신 .\gradlew.bat, npm 대신 npm.cmd를 사용한다. Flyway가 테스트 DB를 먼저 준비한다. 브라우저 시험은 포트 15187과 18187에 독립 서버를 띄우고 개발 DB에 시각별 샘플을 생성한다. 새 DB에서는 WITHLY_EXPECT_EMPTY=1을 지정해 빈 결과도 단언할 수 있다.

~~~sh
cd backend
bash gradlew clean test bootJar
cd ../frontend
npm ci
npm test
npm run build
npm run e2e
~~~

3. 일상 개발은 backend에서 Wrapper의 bootRun을 실행하고 별도 셸의 frontend에서 npm run dev를 실행한다. http://127.0.0.1:5173 에서 시작하며 API는 127.0.0.1:18080으로 프록시한다. 복원 시험은 전용 Windows 인스턴스에 한해 루트에서 node scripts/verify-restore.cjs로 실행한다. 덤프와 생성된 복원 DB는 로컬에 남는다.
