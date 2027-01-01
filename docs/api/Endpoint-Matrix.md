# B안 추적표 · /api/v1 기준

[승인 명세 §1·5](../planning/Phase05-Features-and-Policies.md)의 U·R·S를 F·P·T로 연결한다. 각 행은 화면 과제 → 공개 Service → [동명 업무 데이터](../database/Data-Dictionary.md) → 결과의 후보 경로다. 07에 화면별로 대조한다.

기능·정책·검수·서비스 | 경로 | 행동 | 입력 | 출력(* 목록) | 성공
---|---|---|---|---|---
F03 P10 T03 catalog | GET /catalog/items | 표본검색 | - | *Item | 200
F03 P10 T03 catalog | GET /catalog/items/{itemId} | 표본근거 | - | Item | 200
F03 P10 T03 catalog | GET /catalog/categories | 유형조회 | - | *Category | 200
F02·10 P01·09 T02·07·09 asset | GET /assets | 보유목록 | - | *Asset | 200
F02·10 P01·09 T02·07·09 asset | POST /assets | 개별등록 | AssetInput | Asset | 201
F02·10 P02 T02·09 asset | GET /assets/{assetId} | 보유상세 | - | Asset | 200
F02·10 P02 T02·09 asset | PATCH /assets/{assetId} | 입력정정 | AssetPatch | Asset | 200
F02·10 P02 T02·09 asset | DELETE /assets/{assetId} | 보관 | - | - | 204
F01 P01 T01·02 environment | GET /environments | 목적별조회 | - | *Environment | 200
F01 P01 T01·02 environment | POST /environments | 환경시작 | EnvironmentCreation | Environment | 201
F01·07 P02·08 T01·06 environment | GET /environments/{environmentId} | 현재구성 | view 선택 | Environment 또는 CurrentConfiguration | 200
F01·07 P02·08 T01·06 environment | PATCH /environments/{environmentId} | 이름·목적·역할·작업·관계 수정 | Setup | Environment | 200
F02 P01 T02 environment | POST /environments/{environmentId}/assets | 역할연결 | Link | Environment | 201
F02 P01 T02 environment | DELETE /environments/{environmentId}/assets/{assetId} | 환경에서분리 | - | - | 204
F04 P03 T04 changeplan | GET /environments/{environmentId}/plans | 계획목록 | - | *Plan | 200
F04 P03 T04 changeplan | POST /environments/{environmentId}/plans | 가상변경 | Draft | Plan | 201
F04 P03 T04 changeplan | GET /plans/{planId} | 기준과차이 | - | Plan | 200
F04 P03 T04 changeplan | PATCH /plans/{planId} | 계획편집 | Draft | Plan | 200
F04 P03 T04 changeplan | DELETE /plans/{planId} | 미참조초안삭제 | - | - | 204
F04 P03 T04 changeplan | POST /plans/{planId}/decisions | 유지보류재개취소 | Decision | Plan | 200
F05~07 P05~08 T01·05·09 changeplan→analysis | POST /plans/{planId}/analysis | 유지안과변경안비교 | Period | Comparison | 201
F08 P03 T08 changeplan→lifecycle | POST /plans/{planId}/apply | 실제적용기록 | Apply | Event | 201
F05~07 P05~08 T01·05 environment→analysis | GET /environments/{environmentId}/compatibility | 현재판정compatibility | - | *Finding | 200
F05~07 P05~08 T01·05 environment→analysis | GET /environments/{environmentId}/costs | 현재판정costs | Period | Cost | 200
F05~07 P05~08 T01·05 environment→analysis | GET /environments/{environmentId}/fulfillment | 현재판정fulfillment | - | *Finding | 200
F08 P04 T06 changeplan→lifecycle | POST /events | 예정또는외부사실 | Fact | Event | 201
F08·09 P04 T06 lifecycle | POST /events/{eventId}/results | 사후관측과정정 | Result | Event | 201
F08 P04 T06 lifecycle | GET /assets/{assetId}/lifecycle | 사건조회 | - | *Event | 200
F09 P04 T06 lifecycle | GET /environments/{environmentId}/history | 변경이유와결과 | - | *Event | 200
F09 P04 T06 lifecycle | GET /environments/{environmentId}/versions | 버전목록 | - | *Version | 200
F09 P04 T06 lifecycle | GET /environments/{environmentId}/versions/{versionId} | 당시구성 | - | Version | 200
F09 P04 T06 changeplan | GET /plans/{planId}/analysis/{analysisId} | 당시판단 | - | Comparison | 200

개인 직접 입력은 AssetInput으로 받는다. 공용 표본 쓰기와 환경 전체 삭제는 보류한다. F11은 공개 예시만 검토하고 F12·13은 후속으로 둔다.

## 08 실행 경계

openapi.yaml의 x-phase 08은 자산·환경 목록과 개별 조회, 각각 등록, 연결 및 해제다. 07 보유 등록과 공유 해제에 대응한다. 당시 나머지 24개 작업은 검토 대기였다. 입력 전용 스키마 2개를 추가했다.

## 09.1 · 실행 중인 읽기 계약

위 F03의 search → CatalogService.search, item → CatalogService.item, categories → CatalogService.categories(기본) 또는 CatalogService.explore(view=explore)를 구현했다. [매개변수·응답](API-Conventions.md) · [OpenAPI](openapi.yaml) · [검증](../reports/Phase-09.1.md). 실행 중인 작업은 08의 8개와 09.1의 3개다. 나머지 21개는 후속 승인 대상이다.

## 09.1 · 읽기 동작 세 개의 확장

F03 search에서 기존 type 단일 호출과 반복 type·kind·purpose를 지원한다. categories의 기본 응답은 Category 배열이고 view=explore 단독이면 CatalogExplorer다. item은 같은 후보의 원본 DTO다. 기존 11개 작업 유지. [상세 계약](openapi.yaml) · [시험](../reports/Catalog-Discovery.md)

## 09.2 · 보유 자산 관리

실행 범위는 08의 8개, 09.1의 3개, 09.2의 editAsset 및 archive로 13개다. 자산 POST는 AssetRegistration, PATCH는 AssetPatch, DELETE는 204다. [입력 정책](API-Conventions.md).

## 09.3 · 환경 구성과 공유 역할

실행 중인 14개는 08의 8개, 09.1의 탐색 3개, 09.2의 자산 2개, 09.3의 configure 1개다. PATCH /environments/{environmentId}는 Setup → Environment와 ETag를 반환한다. POST /environments는 EnvironmentCreation을 유지한다. [필드와 오류](API-Conventions.md).

## 09.4 · 현재 환경 상태 조회

실행 작업 14개를 유지한다. 환경 단건 GET에서 view를 생략하면 Environment와 ETag를 반환한다. view=current는 CurrentConfiguration(environment, references)를 반환한다. [조회 기준](API-Conventions.md).

## 09.5 · 현재 환경 분석

F05~07 현재 분석 GET 세 건을 활성화해 14개에서 17개로 확장했다. 환경 단건 하위 compatibility, costs, fulfillment가 대상이다. 기존 자산 등록·수정과 환경 수정으로 입력한다. changeplan은 대기다. [요청과 검수](../reports/Phase-09.5.md).

## Phase 09.6 · 변경 계획

기존 17건에 GET·POST /environments/{environmentId}/plans, GET·PATCH·DELETE /plans/{planId}, POST /plans/{planId}/decisions를 더해 23건을 실행했다. [상세 계약](openapi.yaml)

## Phase 09.7 · 유지안과 변경안

실행 24개. POST /plans/{planId}/analysis 추가. GET /plans/{planId}의 latestComparison·validity·expiryReasons와 POST /plans/{planId}/decisions의 keep을 연결한다. 과거 결과 단건 조회는 F09에 남긴다.
