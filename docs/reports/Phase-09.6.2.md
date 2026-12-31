# Phase 09.6.2 · 잔여 결함 검증

작업 전 로컬과 원격 main의 기준은 aed60ccb989b740c1e3934e5179b3964a02249ac였다. 실제 보유 자산을 바꾸지 않고 목적별 구성과 가상 후보를 살펴볼 수 있도록 입력과 표시 경계를 정리했다. 저장 시험은 격리 MySQL과 Spring Boot, React, Chrome을 연결해 실행했다. 외부 검수는 별도 가상 데이터로 조회만 했다.

## 결함별 판정

### P1-01 · 로컬 충족

[실패 실행](https://github.com/junyeong2107/Withly/actions/runs/52864599918)의 30건 중 실패한 SharedAssetTest.planConflictsAreAtomicAndOwned 538행을 대조했다. MySQL 8.4.10의 CURRENT_USER()는 withly_ci@%, log_bin=1, log_bin_trust_function_creators=0이었다. SHOW GRANTS는 전역 USAGE와 withly_dev 및 withly_test에 대한 스키마 권한이었다. 이 계정으로 트리거를 생성할 때 다음 오류를 재현했다.

> ERROR 1419 (HY000) at line 3: You do not have the SUPER privilege and binary logging is enabled (you *might* want to use the less safe log_bin_trust_function_creators variable)

.github/workflows/phase08.yml의 일회성 MySQL 초기화에서만 root가 log_bin_trust_function_creators를 1로 설정한다. 동일 계정으로 생성 성공. backend에서 gradlew.bat --offline test --tests "*SharedAssetTest" bootJar 실행, JUnit XML 19건 성공, 실패·오류·생략 0건. fail_plan_receipt의 SQLSTATE 45000으로 HTTP 500 발생 후 계획과 요청 기록 모두 0건, 같은 키 재시도 201. 경쟁 수정·중복 요청·소유권 검사도 유지했다. 운영 권한과 서버 코드는 그대로다.

### P1-02 · 충족

scripts/review-readonly.cjs에서 React의 신규 계획 경로만 누락돼 외부 직접 접근이 404였다. 환경 ID 뒤 plans/new를 명시적으로 허용했다. app/main.jsx에서 양식 입력은 가능하고 저장은 차단된다고 안내한다. 아래 HTTPS 경로 검사로 확인했다.

### P1-03 · 충족

구분자가 있는 비용 설명을 일반 이름으로 치환해 정상 이름 뒤에 이름 확인 안내가 붙었다. features/analysisLabels.js와 Analysis.jsx에서 같은 기준 구성의 자산명과 식별자 전체를 대응시키고 역할과 비용 사유를 구분했다. shared/ui.js와 NameInput.jsx는 이름 전체가 식별자인 경우에만 확인을 안내하고 미수정 원문을 보존한다. 동명은 모델·버전 등과 목록 순서로 구분한다.

tests/e2e/period-charges.cjs에서 미입력은 확인된 비용 없음, 실제 무료 결제는 0원, 일부만 확인된 경우 중복 제외 후 12,000원으로 표시했다. 동명·UUID 이름·구분자·[abcdef]와 버전이 섞인 한글 이름도 확인했다. 모델만 수정한 뒤 원래 이름을 재조회했다. 비용 계산과 원본 응답은 보존했다.

### P1-04 · 충족

PlanEditor.jsx에서 직접·보유·카탈로그·직접 순으로 작성 후 가운데를 지우면 보유 입력 방식이 다음 항목에 남았다. 새 행마다 고정 키를 부여하고 후보 방식과 변경 내용을 함께 관리한다. plan-rows.cjs에서 앞·중간 삭제와 추가 후 카탈로그·보유·직접 순서, 후보 참조, 모델·버전·역할·조건·비용과 POST 201, GET, 편집 재진입을 확인했다. 화면 키는 요청에 없었다. repeated-fields.cjs로 결제·근거·작업·관계의 앞·중간 삭제 후 저장과 재조회를 확인했다. 제어 입력값이 일치해 해당 배열은 유지했다.

### P2-01 · 충족

AssetEditor.jsx와 PlanEditor.jsx의 공통 입력 순서가 유형별 판단을 어렵게 했다. shared/ProductInfo.jsx로 기본 정보와 추가 정보를 구분했다. 실물·소프트웨어·AI·서비스 각각 등록·수정, 카탈로그 등록과 후보 재조회, 입력 방식 세 가지를 확인했다. changeplan-ui.cjs로 추가·제거·교체·업데이트와 실제 환경 불변을 확인했다. plan-utf8.cjs에서 한글 계획과 보유 후보 예정 비용 저장·재조회가 통과했다.

### P2-02 · 충족

Forms.jsx, Configuration.jsx, CurrentState.jsx, Analysis.jsx에서 구성 편집과 저장 상태, 분석을 구분했다. 중첩된 동일 설명과 반복 역할을 줄이고 빈 작업·관계와 미확인 정보를 구별했다. 빈 환경과 구성 환경, 근거 편집, 기간 조회를 조작했다. Chrome에서 비용 요청에 503을 모의 주입해 실패 안내를 확인하고 차단 해제 후 다시 조회했다. 1920×993에서 검수 자산 영역 높이는 190px, 첫 값 너비는 402px였다.

### P2-03 · 충족

CatalogFilters.jsx, CatalogResults.jsx, CatalogDetails.jsx, pages/Catalog.jsx와 catalog.css에서 펼침과 선택, 상세 복귀를 분리했다. 390px에서 목적 선택 직후 정렬하면 이전 조건으로 URL을 덮어썼다. 마지막 URL을 기준으로 갱신했다. phase08.cjs의 exploreChecks를 1440·390px로 분리 실행해 복수 선택, 축 안 OR·축 간 AND, 조건 해제·초기화·검색·정렬·페이지·빈 결과를 점검했다. catalog-restore.cjs로 4종 20분류와 동명 목적을 확인했다. 뒤로 가기와 목록 링크 복귀 후 각각 1058px, 1648px로 원위치였고 주소·선택·결과 초점이 일치했다.

### P2-04 · 브라우저 범위 충족

AnalysisInputs.jsx, Analysis.jsx, Library.jsx, shared/theme.css와 관련 양식에서 날짜 범위, 직접 영향, 결제 포함·제외와 출처 권한을 설명했다. 마우스, 키보드 Space, Chrome 터치 에뮬레이션과 오류 후 재시도를 확인했다. 실제 휴대전화와 보조공학 기기 검사는 미검증이다.

## 실행 방법

격리 서버에 연결한 로컬 프런트 포트를 PORT로 지정한다. tests/e2e에서 period-charges.cjs, repeated-fields.cjs, plan-rows.cjs, catalog-restore.cjs를 각각 node 파일명 PORT로 실행한다. 저장 시험은 가상 자료를 생성한다. 실제 사용자 DB와 외부 검수 서버에서는 실행하지 않는다.

## 통합 결과

- 충족. Chrome에서 1920·1440·1280·1024·768·430·390·360px로 27개 화면 상태와 기간 비용 결과·실패·복수 후보 양식을 확인했다. 문서 가로 넘침, 자식 경계 초과, 비정상 세로 줄바꿈과 이름 없는 입력이 검출되지 않았다. [abcdef] 표시는 직접 입력한 시험 이름이었다. 모든 폭에서 전체 업무를 반복하지 않았다.
- 충족. 실제 저장 및 재조회, 공유 자산 시험과 기존 23개 HTTP 계약 근거를 사용했다. Node 7건과 Vite 빌드 통과. API·Flyway V1~V7·의존성 변경 없음. 기존 비교 제한과 실제 결제 분리를 유지했다.
- 충족. [기존 Cloudflare HTTPS](https://bikes-tract-thru-roland.trycloudflare.com/)에서 HTML과 정적 파일 7개가 로컬 빌드와 바이트 단위로 일치했다. 홈·카탈로그 목록과 상세·자산·환경·계획 목록과 신규·상세 8개 경로에서 HEAD, 직접 GET, 새로고침 200. 메뉴와 계획 만들기 이동, 한글 입력, 390px 후보 유형 변경, 상세 복귀와 분석을 조작했다. 자산·환경·계획 조회 200, 전자책 단말기 · 비용 미입력 표시. 비허용 경로 8개 404, 쓰기 4종 405, 메서드 우회 헤더 400, CSP와 nosniff 확인.
- 미검증. 원격 CI의 이전 실행은 실패다. 이번 수정은 로컬에만 있으며 원격 재실행과 사용자 독립 검수는 남아 있다. 전체 Chrome 안정화와 비교 개발은 이번 범위에 해당하지 않는다.
