# Phase 09.6.2 · 잔여 결함 검증

작업 전 로컬과 원격 main의 기준은 aed60ccb989b740c1e3934e5179b3964a02249ac였다. 실제 보유 자산을 바꾸지 않고 목적별 구성과 가상 후보를 살펴볼 수 있도록 입력과 표시 경계를 정리했다. 저장 시험은 격리 MySQL과 Spring Boot, React, Chrome을 연결해 실행했다. 외부 검수는 별도 가상 데이터로 조회만 했다.

## 기존 결함별 판정 · 최초 검수 기록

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

## 최초 통합 결과 · 원격 실행 이전

- 충족. Chrome에서 1920·1440·1280·1024·768·430·390·360px로 27개 화면 상태와 기간 비용 결과·실패·복수 후보 양식을 확인했다. 문서 가로 넘침, 자식 경계 초과, 비정상 세로 줄바꿈과 이름 없는 입력이 검출되지 않았다. [abcdef] 표시는 직접 입력한 시험 이름이었다. 모든 폭에서 전체 업무를 반복하지 않았다.
- 충족. 실제 저장 및 재조회, 공유 자산 시험과 기존 23개 HTTP 계약 근거를 사용했다. Node 7건과 Vite 빌드 통과. API·Flyway V1~V7·의존성 변경 없음. 기존 비교 제한과 실제 결제 분리를 유지했다.
- 충족. [기존 Cloudflare HTTPS](https://bikes-tract-thru-roland.trycloudflare.com/)에서 HTML과 정적 파일 7개가 로컬 빌드와 바이트 단위로 일치했다. 홈·카탈로그 목록과 상세·자산·환경·계획 목록과 신규·상세 8개 경로에서 HEAD, 직접 GET, 새로고침 200. 메뉴와 계획 만들기 이동, 한글 입력, 390px 후보 유형 변경, 상세 복귀와 분석을 조작했다. 자산·환경·계획 조회 200, 전자책 단말기 · 비용 미입력 표시. 비허용 경로 8개 404, 쓰기 4종 405, 메서드 우회 헤더 400, CSP와 nosniff 확인.
- 미검증. 원격 CI의 이전 실행은 실패다. 이번 수정은 로컬에만 있으며 원격 재실행과 사용자 독립 검수는 남아 있다. 전체 Chrome 안정화와 비교 개발은 이번 범위에 해당하지 않는다.

## 추가 검수 · c8f62f4 이후 최종 판정

이 절이 위의 최초 검수 결과보다 우선한다. [기준 실행](https://github.com/junyeong2107/Withly/actions/runs/52920750378)에서 서버 시험과 빌드는 성공했다. Chrome의 두 상태 안내가 하나의 선택자에 걸려 strict mode violation이 발생했다. 처리 중과 조건에 맞는 자산 2개가 함께 노출된 시점이다. 로컬 후속 수정은 미푸시 상태며 원격 성공은 미검증이다.

### P1

- 01 트리거와 롤백 충족. 기준 실행의 서버 성공과 위의 MySQL 증거를 재사용한다. 시험 권한과 워크플로는 변경하지 않았다. 신규 선택자 결함은 로컬 충족. tests/e2e/phase08.cjs에서 시작과 종료 모두 처리 중 문구로 status를 한정했다. 격리 Chrome에서 최초 조회 실패, 차단 중 로딩 확인, POST 201 후 응답 유실, 별건 저장, 첫 키 재전송과 이름 재검색 1건을 확인했다. 3개 요청의 첫·마지막 키가 일치하고 가운데 키는 달랐다.
- 02 충족. 기존 경로 수정 유지. 외부 Chrome 최종 빌드에서 8경로 GET·HEAD·새로고침 200, 잘못된 8경로 404, 쓰기 4종 405와 우회 헤더 400이었다.
- 03 충족. 외부 단말기 명칭과 비용 미입력을 재확인했다. 실제 0원 및 부분 합계는 기존 계산 시험을 재사용했다. 같은 이름의 가상 자산 여러 개 중 실제 선택된 상세 응답 ID를 기준으로 모델만 편집해 UUID 원본과 구분자 포함 이름이 유지됨을 확인했다. 최초 시험 준비 중 기본 페이지에 자료가 없어 격리 목록 범위를 늘렸다.
- 04 충족. PlanEditor.jsx의 후보 방식·변경 유형·기준 선택이 행 자체를 다시 만들어 사용자의 초안을 지웠다. 편집 세션의 행 키와 유형별로 입력을 복원하고 활성 변경만 전송한다. 삭제 후 인접 입력 또는 추가 버튼으로 초점을 이동한다. tests/e2e/plan-rows.cjs에서 앞·중간 삭제 및 재추가, 직접→보유→카탈로그→직접, 교체→제거→업데이트→추가를 거쳐 모델·버전·조건·비용·역할·출처를 확인했다. 처음에는 결제 출처를 수정하고 후보 출처를 검사해 실패했다. 직접 입력 자료 영역으로 범위를 좁힌 후 전송과 GET 양쪽의 이용 범위가 일치했다. repeated-fields.cjs에서 결제·판정·작업·관계가 일치했다. changeplan-ui.cjs와 plan-utf8.cjs로 계획 수정·보류·재개·기준 갱신·취소, 한글과 비용, 실제 구성 불변을 확인했다. 선택 전환용 값은 편집 종료 시 폐기한다.

### P2

- 01 충족. CatalogResults.jsx와 CatalogDetails.jsx의 정보가 없을 때 선택한 유형의 명칭을 쓴다. CurrentState.jsx의 모델·버전 중심 표기를 ProductInfo의 주 정보와 저장된 추가 속성으로 교체했다. Plans.jsx의 변경 전후 항목명과 보유 후보 설명도 맞췄다. 네 종류의 등록·변경 및 카탈로그 연계, 후보 저장·재편집을 격리 Chrome에서 확인했다. 최초 후보 시험이 이전 포트의 자료를 찾아 실패해 동일 격리 DB의 생성 환경으로 지정했다.
- 02 충족. 현재 상태의 자산 세부 정보, 공유 역할, 작업·관계 및 분석 뷰를 대조했다. Analysis.jsx에서 서버 연결 실패를 날짜 오류처럼 안내하던 문구를 바로잡았다. 503 모의 응답과 실제 재조회 성공을 구분했다. 빈 상태와 중첩 방지 근거는 최초 검수와 이번 current·environment·configuration·analysis·failure 자료를 함께 사용한다.
- 03 충족. catalog-restore.cjs에서 1440·390px, 목적과 같은 이름인 세부 분류, 연속 정렬, 초기화, 빈 결과, 다음·이전, 브라우저 뒤로 가기와 상세 복귀를 시험했다. 원래 스크롤 1058·1648px와 복귀 위치가 일치했다. phase08.cjs의 exploreChecks에서 복수 축과 잘못된 계층을 확인했다. 검색 정책과 URL은 유지했다.
- 04 브라우저에서 충족. AnalysisInputs.jsx의 자료 이용 범위, 역할 안내, 조회 오류, 반복 행의 그룹과 키보드 초점을 점검했다. 터치 에뮬레이션과 실제 단말은 구분한다. 실기기·보조공학 장치·사용자 독립 검수는 미검증이다.

### 독립 검수용 원자료

저장소 루트 .tmp/Withly-09.6.2-review.zip을 풀어 index.html에서 상태와 폭을 선택한다. 아래 자료는 Codex가 실행했으며 외부 검수자의 실행과 구분한다. 가상 자료와 요청 추적은 로컬에만 둔다.

- 충족. 최종 빌드 Chrome 30상태 × 8폭 = 240개 JPEG와 동일 이름의 JSON. measurements.json은 전체 실측이다. home, catalog, catalog-kind, item, assets, register 및 세 추가 유형, asset, edit, charges, environment, current, analysis, proof, configuration, link, create, review, plans, new, software, forecast, ai, service, plan, cost-result, failure, mixed. 1920×993과 1440·1280·1024·768·430·390·360×844에서 요청 폭과 실제 폭 차이, 문서 넘침, 경계 초과, 비정상 협폭과 레이블 누락이 각각 0건이었다. major는 요소와 x·y·폭·높이다. 1920 현재 상태의 본문 작업 영역은 923×1646px, 첫 근거 목록은 518×158px였다. raw 탐지의 대괄호 여섯 글자는 입력한 시험 모델명이다. 자동 실측은 모든 줄바꿈에 대한 사람의 주관 평가를 포함하지 않는다.
- 충족. Chrome 로컬 15962 → Spring Boot 18962 → 격리 MySQL 8.4.10의 가상 자료를 사용했다. api.json에 23개 작업 66건의 메서드·경로·헤더·본문·기대 상태·응답을 기록했다. 30건 성공, 의도한 400 22건·404 8건·409 6건. phase08.cjs의 계약 검사와 동일한 OpenAPI 입력·응답 대조, 목록 커서, 동일 키 재전송과 본문 변경 거절, 이전 수정 기준 거절, 계획 삭제 후 404, 자산 보관 후 재조회까지 검사했다. 소유권·경쟁·원자성은 서버 구현과 마이그레이션이 같은 기준 main의 SharedAssetTest 중 configurationRejectsOtherWorkspacesAndUnlinkedReferences, planConflictsAreAtomicAndOwned, concurrentLinks와 기존 롤백 검사를 재사용했다. 23개마다 개별 경쟁 시험을 했다는 의미는 아니다. API·Flyway·MySQL 설정·의존성 변경은 해당 없음.
- 재현은 압축 내 README.txt를 따른다. 위 격리 환경에서 node tests/e2e/plan-rows.cjs 15962, repeated-fields.cjs, changeplan-ui.cjs, catalog-restore.cjs를 같은 포트로 실행한다. plan-utf8.cjs는 위 계획 시험에서 생성한 환경 ID도 받는다. 추가 증거의 스크립트는 당시 시험 자료에 의존한다.

| 작업 | HTTP | 건수 | 관측 상태 |
|---|---|---:|---|
| assets | GET | 7 | 200, 400, 404 |
| asset | GET | 3 | 400, 404, 200 |
| environments | GET | 7 | 200, 400, 404 |
| environment | GET | 3 | 400, 404, 200 |
| register | POST | 6 | 400, 201, 409 |
| create | POST | 5 | 400, 201, 409 |
| link | POST | 10 | 400, 404, 201, 409 |
| plan | POST | 3 | 201 |
| planDetail | GET | 2 | 200, 404 |
| plans | GET | 1 | 200 |
| revise | PATCH | 1 | 200 |
| decide | POST | 1 | 200 |
| discard | DELETE | 1 | 204 |
| detach | DELETE | 5 | 400, 409, 204, 404 |
| configure | PATCH | 1 | 200 |
| compatibility | GET | 1 | 200 |
| costs | GET | 1 | 200 |
| fulfillment | GET | 1 | 200 |
| editAsset | PATCH | 3 | 200, 409 |
| archive | DELETE | 1 | 204 |
| categories | GET | 1 | 200 |
| search | GET | 1 | 200 |
| item | GET | 1 | 200 |

### 외부 Chrome 검수 동선

[홈](https://bikes-tract-thru-roland.trycloudflare.com/) · [카탈로그](https://bikes-tract-thru-roland.trycloudflare.com/catalog) → 상세 보기 → 목록으로 · [자산](https://bikes-tract-thru-roland.trycloudflare.com/assets) → 자산 등록 또는 상세 보기 → 수정 · [환경](https://bikes-tract-thru-roland.trycloudflare.com/environments?room=3a9c31b2-2d0b-4845-a66e-7166dfb57fa3) → 현재 상태 보기 또는 현재 환경 분석 → 기간 비용 조회 · [계획 목록](https://bikes-tract-thru-roland.trycloudflare.com/environments/3a9c31b2-2d0b-4845-a66e-7166dfb57fa3/plans) · [신규 양식](https://bikes-tract-thru-roland.trycloudflare.com/environments/3a9c31b2-2d0b-4845-a66e-7166dfb57fa3/plans/new).

- [비교 준비됨](https://bikes-tract-thru-roland.trycloudflare.com/environments/3a9c31b2-2d0b-4845-a66e-7166dfb57fa3/plans/9f02d2d3-24ba-477f-a4af-29fa743eaa16)
- [보류](https://bikes-tract-thru-roland.trycloudflare.com/environments/68dad1b8-7508-4bab-8480-1ad6ef20653c/plans/118f2b66-43a1-4195-a0d7-b2ce30eff857)
- [작성 중](https://bikes-tract-thru-roland.trycloudflare.com/environments/68dad1b8-7508-4bab-8480-1ad6ef20653c/plans/9d03baa3-b6c1-4d97-8c8c-0d42121aef2d)
- [재검증 필요](https://bikes-tract-thru-roland.trycloudflare.com/environments/68dad1b8-7508-4bab-8480-1ad6ef20653c/plans/4bdcd754-fc0a-4b26-98b9-7906e4ee3c75)
- [취소됨](https://bikes-tract-thru-roland.trycloudflare.com/environments/68dad1b8-7508-4bab-8480-1ad6ef20653c/plans/c779fde7-734d-425a-b94d-db5b8cc6cfd1)

기존 검수 환경의 비교 준비 상태를 보존했다. 가상 검수실을 따로 생성하고 조명을 연결해 기존 초안의 재검증 상태를 만들었다. 빈 초안 보류는 409로 거절됐다. 가상 조명 연결 제거를 제안한 별도 계획의 보류 기록을 확인했다. HTTPS에서 각 상세와 상태 문구가 일치했다. HTML과 정적 파일 15개가 로컬과 일치하고 자산·환경·계획 조회 200, 한글과 390px 후보 입력을 확인했다. 기존 터널과 쓰기 차단 정책을 유지했다. 실제 독립 검수와 신규 원격 CI는 미검증이다. Phase 09.7은 승인 대기다.

## 최종 잔여 검수 · 구현 기준 ac2efb5b92cf0bae7895541a81824d59ecd352a0

이 절은 이전의 푸시 대기 및 원격 실행 전 기록을 갱신한다. 작업 전 로컬 main은 위 SHA, 원격 main은 부모 커밋이었다. 작업 트리는 깨끗했다. git diff HEAD^ HEAD의 대상 14개를 검토했다. 문서 5개, 화면 7개, 시험 2개다. phase08.cjs의 자산 처리 시작·종료 모두 처리 중 문구를 정확히 한정한다. 상태 안내, 실제 201 응답 유실, 키 재사용과 개수 검증을 유지한다. PlanEditor의 유형·후보별 임시 입력과 행 삭제 후 초점 이동, 정보·권리·오류 안내가 포함된다. 서버, API 명세, V1~V7, CI 구조 및 시각 체계에 대한 변경은 없다. 최종 보고서만 후속 커밋하며 ZIP은 로컬 전달용이다.

### 기존 실행과 추가 증거의 적용 범위

- 사용자가 전달한 ChatGPT 독립 결과는 8폭 248조합, 조회 12개 및 외부 쓰기 차단이다. Codex의 30상태 × 8폭 240건과 별개다. 독립 쓰기 실행과 새 표본의 독립 검수 결과는 아직 받지 않았다.
- ZIP 원본 492개 파일을 풀어 각 항목의 SHA-256을 기존 자료와 대조했다. 원본 캡처와 전체 DOM 실측·개별 JSON, JPEG 실제 폭과 요청 폭, 동일 이름, 240개 조합, 66건의 기대 응답을 확인했다. 초기 자료에 없던 SHA, 시험 근거, 보완 기록과 실행 절차만 추가한다. index.html과 write-index.md에서 자료를 찾을 수 있다.
- Endpoint-Matrix.md의 09.6까지 활성 경로, OpenAPI와 AssetController·EnvironmentController·PlanController를 대조했다. 미래 분석 작업은 제외했다. 12조회와 11쓰기 계약이 기존 기록에 모두 있다. 예외와 전후 데이터가 부족한 부분은 가상 DB의 새 항목에 한정해 측정했다. 각 번호는 JSON 배열의 1부터 시작하는 순번이다. 204는 본문이 없다.

| 쓰기 작업 | 기존 api.json 성공·오류 또는 중복 | extra-writes.json 전후와 재조회 | final-writes.json 추가 근거 | 판정 |
|---|---|---|---|---|
| POST /assets | 25~27 | 1~3 신규 검색·201·일치 | 1~2 | 충족 |
| PATCH /assets/{id} | 59~61 | 21~23 수정과 재조회 | 10·14·33~34 | 충족 |
| DELETE /assets/{id} | 62~63 | 23~25 보관 후 archived | 33~34 이전 기준 거절 | 충족 |
| POST /environments | 28~29 | 4~6 생성 후 상세 | 3 | 충족 |
| PATCH /environments/{id} | 55 | 19~21 목적 변경 | 35~36 충돌 후 불변 | 충족 |
| POST /environments/{id}/assets | 30~39 | 6~8 역할 포함 | 4~5 | 충족 |
| DELETE /environments/{id}/assets/{assetId} | 49~54 | 8·18~19 연결 제거와 수정 번호 증가 | 해당 없음 | 충족 |
| POST /environments/{id}/plans | 40~43 | 9~13 이전 기준 409·목록 불변·생성 | 27~28 | 충족 |
| PATCH /plans/{id} | 44 | 13~15 수정·재조회 | 16~20 두 종류의 충돌 | 충족 |
| DELETE /plans/{id} | 46~48 | 해당 없음 | 28~32 이전 번호 거절·삭제·404 | 충족 |
| POST /plans/{id}/decisions | 45 | 15~17 취소와 상세 | 7~8·25~26 허용되지 않은 결정 거절 | 충족 |

기존 가상 MySQL의 66건은 유지했다. 보완 25건과 36건은 별도 파일로 제공한다. 쓰기 요청의 본문과 Content-Type, If-Match, Idempotency-Key 등 실제 업무 헤더, 응답과 기대 상태를 기록했다. 201 재생은 등록·연결·계획 생성에서 확인했다. PATCH의 이전 기준 재전송은 409이며 두 번째 저장이 발생하지 않았다. 서로 다른 요청의 실제 동시 실행과 순차적인 낡은 번호 검사는 구분한다. 서버 소유권·경쟁·장애 후 롤백은 위의 SharedAssetTest 19건과 기준 원격 서버 성공을 재사용한다. 서버 시험 폴더, 컨트롤러, 마이그레이션과 명세의 Git 트리가 일치한다. 모든 작업마다 각 장애를 주입한 것은 아니다.

### 기준 갱신

[실제 교체가 있는 재검증 필요 계획](https://bikes-tract-thru-roland.trycloudflare.com/environments/dbc728b1-b820-4fa2-a02e-2a0d511d02d4/plans/886831b4-642d-4985-a88b-90c44c604483)에서 기준 갱신 검토를 누른다. 검수용 DB에만 새 가상 환경, 기준과 보유 후보, 교체 1건, 보류·재개 2건을 생성했다. 작성 후 환경 목적과 후보 모델·버전을 바꿨다. 외부 HTTPS Chrome에서 실제 stale, 저장 comparable, 변경 차이 2건, 현재 구성과 높이 조절형 후보, 검토 버튼 및 갱신 양식을 확인했다. 양식 열기 전후 GET이 동일했다. 외부 쓰기 차단은 유지했다. 기존 가상 계획 중 ‘작성 중’이나 ‘보류’가 제목에 들어간 빈 계획은 조명 연결로 이미 stale이다. 화면 상태 문구와 응답 state를 기준으로 구분한다. 기존 항목은 보존했다.

격리 쓰기 시험에서 11번 GET의 기준과 후보가 8번 저장본과 같았다. 16번 오래된 후보 정보로 409 후 17번 재조회가 같았다. 18번 명시적 갱신으로 계획 수정 번호 2 → 3, 기준 환경 1 → 2, 후보 0 → 1, stale → comparable 및 차이 0건이었다. 변경 항목과 결정 배열이 그대로였다. 19번 이전 계획 번호 재전송 409, 20번 GET 일치. 12~15번과 21~24번의 구성·두 자산·결제 및 기간 비용 응답이 같았다. 이 결과는 계획 갱신 범위에 해당한다. 비교 결과 없는 유지 요청 25번도 409였다.

### 종료 판정

- 구현 및 Codex 범위 실행 검수 충족. 기존 검증은 변경 영향에 따라 재사용했다. 실물 휴대전화와 보조공학 기기는 미검증이다.
- 외부 직접 검토 경로와 격리 재현 자료 제공 충족. 독립 검수는 사용자 전달 결과까지 부분 충족이다. 새 가상 표본과 쓰기의 ChatGPT 독립 실행은 미검증이다.
- GitHub Actions는 동일 커밋의 실행 링크와 단계별 종료 상태를 작업 종료 메시지에서 판정한다. 위의 과거 원격 실패는 당시 기록이다. 추가 보완 이후의 SHA와 CI는 커밋 후 생성되는 근거라서 검수 압축 파일에도 별도로 기록한다. 09.7 진입은 별도 승인 대기다.

### 원격 실행 후 직접 영향 보완

[첫 푸시 3c02f8d](https://github.com/junyeong2107/Withly/actions/runs/52949786254)에서 임시 스키마와 서버 빌드·시험, Node 7건, Vite, 데스크톱 조회 재시도와 요청 키 재사용은 통과했다. 자산 처리 선택자 충돌은 재발하지 않았다. tests/e2e/phase08.cjs:461 catalogChecks에서 상세 복귀 후 목록이 먼저 나타나고 분류 이름이 뒤늦게 들어와 선택 조건 개수가 0 !== 1이었다. 해당 종류의 해제 버튼이 준비된 다음 1개와 원래 항목의 초점을 모두 검증한다. API 날짜를 한국어 표기와 대조하고 유형별 미확인 명칭을 검사한다. Chrome에서 해당 경로만 분리해 실행했을 때 486행의 SL-3 단독 문자열 대기도 실패했다. 표시 규칙에 맞게 모델 · SL-3 전체를 정확히 검사한다. 수정 후 390px에서 4종·23개 상세·빈 목록·정렬·페이지·키보드·다축 조건과 원본 불변 검사가 통과했다. 최초 실행의 원격 UTF-8 단계는 생략됐다. 다음 실행의 실제 결과는 ZIP의 ci.txt에 구분한다.