# 공개 호출 경계 초안

| 호출자 | 허용 대상과 입력 | 정책 책임 |
|---|---|---|
| changeplan | environment 기준 구성·연결 변경, analysis 평가, lifecycle 기록 | F04/F08 차이·결정·명시적 적용 트랜잭션 |
| environment | asset 소유 자산 조회·변경, 관련 환경 찾기는 자체 연결 조회 | F01/F02 목적·역할·작업·버전, 공용 영향 범위 수집 |
| asset | catalog 허용 표본 조회 | F02/F10 개체와 구독·가격, 보관 |
| catalog | 자체 표본 및 근거 | F03 탐색과 버전별 조건 |
| analysis | 전달받은 기준·후보·근거·결제 일정만 사용 | F05~07 compatibility → 판정 결과를 fulfillment 입력으로 전달, cost는 독립 계산 |
| lifecycle | 전달받은 전후 스냅샷·사건·관측 | F08/F09 이력과 정정, 외부 변경은 changeplan이 조정 |
| common | 업무 모듈 의존 없음 | 공통 형식과 오류 변환 |

외부 모듈은 공개 서비스와 값 DTO로만 연결한다. 공용 자산 변경 시 버전 벡터 차이를 읽기·적용 시 판정해 asset에서 계획으로 역호출할 필요가 없다. 순환 허용과 @Lazy 우회를 금지한다.

frontend/src/app(App.jsx, router, providers, styles) → pages(Home, Explore, Environment, Asset, ChangePlan, Lifecycle 각각 Page) → features(위 업무명별 index.js) → shared(api, components, hooks, utilities, constants, styles). 페이지가 여러 공개 진입점을 조합한다. 기능별 api는 shared/api의 Fetch 오류·취소 처리를 사용한다. 입력 초안은 React 지역, 페이지 간 선택·작업 ID만 Zustand, 검색·필터는 URL에 둔다. 서버 응답은 기능별 단일 원본을 유지하고 현재 버전과 가상 변경을 별도 식별한다. 로딩·빈 결과·오류·재시도·중복 제출 차단을 해당 기능에서 처리한다.

## 08 실행 방향

app/main → pages/Library → features/Forms → features/library → features/libraryApi → shared/api. 양식 초안은 컴포넌트가 소유한다. Zustand는 두 화면이 공유하는 조회 결과와 busy·ready·error를 보관하고 refresh와 save로 화면 갱신을 조정한다. libraryApi가 커서 조회 조합, 수정 기준과 요청 키 수명을 맡는다. shared/api는 전송·HTTP 오류 상태와 페이지 순회만 처리한다. 서버 환경 모듈은 자산의 공개 AssetService.get만 호출한다. common은 역호출이 없다. frontend/tests/boundaries.test.js가 소스 import 방향과 화면 순환을 검사한다.

## 09.1 · 탐색의 단방향 의존

- app/main → pages/Catalog → features/catalog.useCatalog → shared/api. 검색어·유형·정렬·페이지 위치는 URL, 직전 커서와 포커스 복귀 대상은 라우터 상태, 한 페이지 결과·시도 횟수는 화면 훅이 소유한다. 유형만 현재 화면에 재사용한다. 이전 요청은 AbortController로 취소하고 뒤늦은 응답을 무시한다. shared의 page는 Next-Cursor를 반환하고 list는 같은 함수를 반복한다. /catalog 직접 진입 시 보유 목록 조회를 생략한다.
- GET → CatalogController → CatalogService → CatalogRepository → catalog_item. 유형은 공통 열거 코드 네 개로 Service에서 조회한다. items와 item은 동일한 공개 조건을 사용한다. common의 Listing, Checks, Problem을 재사용한다. 자산·환경·요청 영수증 서비스 호출, 상호 참조와 외부 호출이 없다. 기존의 asset → catalog는 미래 참조 방향이다.
- 기존 Gradle·npm 잠금 및 빌드 의존성을 유지한다. ORM 매핑, Spring Data, 브라우저 URL과 기존 Motion·React Router를 재사용한다. 새 직접·전이 라이브러리, 별도 전역 저장소, 수집기는 없다. 화면 계층의 순환·미연결 모듈과 서버의 모듈 간 직접 import은 frontend/tests/boundaries.test.js의 실행 경로 및 소스 검사로 확인한다. 런타임 전체 호출 그래프 분석은 범위 밖이다.

## Phase 09.1 · 검색 조건과 공개 목록

기존 승인 경계 안에서 Catalog 화면의 폼·결과·근거가 하나의 경로 컴포넌트에 집중되던 문제를 줄였다. 새 상태 라이브러리나 카탈로그 전용 앱은 불필요했다. pages/Catalog는 라우팅·재시도 연결, features/CatalogFilters는 입력·접힘, catalogQuery는 URL 조합, catalog는 요청 수명, CatalogResults는 페이지·선택 초점, CatalogDetails는 조건과 출처를 맡는다. shared/api와 Pixel은 하위 공용 진입점이다. 라이브러리 자산 및 환경 상태를 검색에 복제하지 않는다. 선택·복귀 기록은 라우터 상태, 공유 가능한 조건은 주소가 기준이다.

서버는 catalog 안에서 Controller → Query 및 Service → Repository → MySQL 경계를 유지한다. Query는 Listing과 공개 선택지 값만 받아 검증한다. CatalogOptions는 불변 응답 자료이며 CatalogItem 영속성 참조는 Repository 안에 있다. 업무 모듈 간 의존과 의존성 파일의 변화는 없다. [검증](../reports/Catalog-Discovery.md)

## 09.2 · 보유 자산 관리

EnvironmentService.link → AssetService.requireActive 및 AssetService.register/edit → CatalogService.item만 업무 경계를 넘는다. 환경 연결과 보관은 같은 소유 자산 행에 쓰기 잠금을 잡는다. 카탈로그 역참조와 신규 의존성은 없다. Library → AssetEditor/AssetDetail → library → libraryApi. 상세는 shared/api로 재조회한다.

## 09.3 · 환경 구성과 공유 역할

EnvironmentController.configure → EnvironmentService.configure → 환경 저장소의 작업 공간별 잠금 → 목적과 기존 연결·작업·관계 검증 → AssetService.requireActive(신규 참조 ID 순서) → flush → View로 이어진다. 이름·역할과 조건 목록은 같은 트랜잭션에 저장한다. 자산 원본은 조회·잠금만 한다. Library → Forms.Room → Configuration → library.save → libraryApi가 단건 PATCH를 전송한다. 연결 POST와 해제 DELETE는 별도 경로다. 기존 Jackson과 Hibernate를 사용한다.

## 09.4 · 현재 환경 상태 조회

Room → CurrentState → shared/api.request → EnvironmentController → CurrentConfiguration.read로 이어진다. 기존 EnvironmentService.get으로 소유권과 환경을 확인한 뒤 AssetService.referenced와 EnvironmentRepository.shared가 같은 작업 공간의 자산과 다른 환경별 역할만 일괄 조회한다. 자산 모듈 내부 저장소는 공개하지 않는다. 환경의 작업·방향 관계와 AssetService.View를 재사용한다. 모듈이나 의존성을 추가하지 않았다.

향후 analysis와 changeplan은 공개 읽기 서비스의 State를 입력으로 사용할 수 있다. 사용자 입력 초안과 조회 결과는 분리하며 가상 변경을 이 조회에 덧씌우지 않는다. 평가·계획을 저장하거나 판정하는 호출은 없다.

## 09.5 · 현재 환경 분석

승인된 environment → analysis 방향을 구현했다. AnalysisController → EnvironmentAnalysis → CurrentConfiguration.read에서 같은 저장 상태를 얻는다. environment가 현재 소유 범위에서 공유 작업만 추가로 조회해 입력 레코드로 변환한다. 다른 업무 모듈의 저장소를 analysis에서 접근하지 않는다. Assessment는 관계 판단을 작업 판단에 전달하며 Costs는 조건 판정과 독립적으로 계산한다. 개인 결제와 입력 출처는 common의 Charge·Source 값으로 전달한다. 결제·근거 저장은 기존 asset·environment 트랜잭션을 유지한다.

CurrentState → Analysis → AnalysisInputs와 AssetEditor → AnalysisInputs가 저장 및 조회를 나눈다. HTTP 응답 헤더를 확인하도록 shared/api의 기존 send를 공개했다. 기존 의존성에서만 구현했으며 새 패키지 설치, 버전·잠금 변경은 없다.

## 09.5 · 호환성 근거 적용 범위

EnvironmentService.Proof → EnvironmentAnalysis → Assessment.Proof에 자산별 coverage를 전달한다. 적용 여부와 숫자 버전 처리는 analysis 안의 Assessment.Scope와 VersionRange가 담당한다. 저장소·모듈·외부 의존성은 유지한다.

## Phase 09.6 · 변경 계획

changeplan → environment.EnvironmentService·CurrentConfiguration, asset.AssetService → catalog.CatalogService. PlanRepository만 계획을 저장한다. 후보는 등록 검사를 공유한다. app → pages/Plans → features/PlanEditor·libraryApi 순으로 연결한다. 추가 라이브러리는 없다.

## 09.6.1 · 사용자 표시 책임

pages/Library, pages/Plans와 features에서 shared/ui의 표시 함수와 shared/NameInput을 사용한다. 이름, 화면용 유형·상태, 날짜·통화, 확인 가능한 선택 설명만 변환한다. 미입력 상태에서 저장된 자산명을 유지할 때 기존 값을 복원한다. 원본 참조 키와 버전은 기존 API 호출 계층에서 관리한다. API가 반환한 식별자를 생성하거나 해석해 도메인 상태를 추론하지 않는다. 저장 모듈과 의존성은 그대로 유지한다. [화면 회귀](../reports/Phase-09.6.1.md)

## Phase 09.7 · 유지안과 변경안

Plans → Comparison → Analysis의 표시 요소를 재사용한다. 서버 PlanController → PlanService → ComparisonEngine → analysis의 Assessment·Costs 순서다. environment가 제공하는 현재 구성과 EnvironmentAnalysis의 입력 조립, AssetService의 결제 근거를 이용한다. 기존 현재 분석 HTTP 세 건을 각각 불러오면 서로 다른 시점이 섞이고 가상 구성을 평가할 수 없다. 따라서 같은 트랜잭션에서 입력을 고정하고 두 안에 같은 계산기를 호출한다. 저장은 PlanRepository가 담당한다. 경계 시험에서 공개 분석 입력과 계산기 의존만 지정한 경로에 허용한다. 신규 라이브러리는 없다.

## 09.7.5 · 같은 요구의 양안 검토

Comparison에서 저장된 양안과 기간을 ComparisonPair에 전달한다. ComparisonPair는 comparisonPairs의 저장 식별 관계와 Analysis의 금액·결제·판정 근거 표시를 공유한다. 환경의 현재 분석을 양안별로 재조회하지 않는다. 새 API와 저장 필드, 외부 라이브러리 추가 없음. 전체 열을 작게 축소하면 긴 제목과 결제 상세 때문에 대응 판정을 놓칠 수 있어 좁은 폭에서만 요구별로 배치한다. [시험과 경계](../reports/Phase-09.7.5.md)
