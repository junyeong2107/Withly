# 데이터 후보 · P01~P10

개인 데이터는 workspaceId와 개별 id로 식별한다. ID는 불투명 문자열 후보, 버전은 증가 정수, 사건일과 결제일은 달력 날짜, 확인 시각은 시점으로 구분한다.

| 후보 | 핵심 속성 | 구별할 의미 |
|---|---|---|
| CatalogItem, Evidence | 유형, 이름, 판본, 지역, 조건, 자료·규칙 버전, URL 또는 직접 근거, 확인일, 권리 | 공개 허용 표본, 개인 확인, 추정, 가상 자료, 철회 |
| Asset | 유형, 이름, 선택 표본, 모델·버전·요금제, 실제 상태, 자산 버전 | 같은 모델의 개별 실물, 계정형 이용권, AI 선택 |
| Purpose, Environment | 목적명, 환경명, 현재 버전 | 빈 구성과 비교 기준 |
| Membership, Edge | 환경·자산, 역할 집합, 시작·끝 연결, 유형 | 공용 참조와 설치·의존 방향 |
| Task, Requirement | 작업명, 필수 여부, 형식·입출력·연동·버전, 환경별 수행 연결 | 근거 기반 충족과 실측 결과 |
| Charge | 결제 단위 키, 유형, 기준 결제일, 주기, 통화, 정확한 십진 금액·단가·수량·단위, 출처 | 0원, 미확인, 과거 지출, 예상 회수 |
| Revision | 환경, 순번, 당시 구성·역할·자산 판본, 사건 | 이전 상태와 현행 포인터 |
| Plan, Change | 기준 버전, 편집 번호, 결정·사유, 다음 확인, 변경 유형, 대상·후보 값 | 가상 차이와 실제 상태 |
| Assessment | 계획 판본, 입력 버전 집합, 기간, 양안 비용·누락, 관계별 호환, 작업 판정, 직접 영향, 근거 | 공식 지원과 실행·성능 구별 |
| Event, Observation | 자산, 유형, 예정·발생일, 이유, 선택 계획·분석, 원기록, 확인일·출처, 실제 비용·결과 | 적용, 외부 변경, 확인 대기, 지연 결과와 정정 |

## 08 적용

V1__shared_assets.sql 기준 workspace는 서버가 지정한다. purpose를 범위 내 이름으로 재사용하고 environment에 연결한다. membership은 환경·자산마다 역할 하나를 갖는다. 양쪽 복합 외래키는 범위 일치를 강제하고 삭제를 제한한다. request_receipt는 재전송 결과를 동일 트랜잭션에 보관한다. 목표 모델의 비용·이력 테이블은 후속 범위다.

## 09.1 · catalog_item

- id는 정규 UUID, name은 이름, item_type은 physical·software·ai·service다. 카테고리 id는 같은 코드이고 한글 이름은 CatalogService의 네 가지 고정 값이다. version은 모델 또는 버전으로 누락 가능하다. 같은 이름의 서로 다른 모델은 별도 id를 쓴다. known_conditions는 확인된 조건을 담은 JSON 문자열 배열이다. 빈 배열이면 조건 미확인이다.
- V2 표본의 source_kind는 fixture, rights는 자체 작성 · 가상 검수용이다. checked_on은 확인일, edition은 근거 판본, region은 적용 지역이다. 자료 자체를 검수 근거로 삼아 외부 URL이 없다. 선택값 미확인 시 응답에서 생략한다. 공개 여부 released는 내부 열이다. 공개 상태와 재배포 권한이 모두 확인된 자체 가상 표본만 현재 범위에서 노출할 수 있다. 개인 근거와 실제 제품 자료의 공개 절차는 별도다.

## 09.1 탐색 · V3 (상단의 유형 고정 및 표본 수는 V2 이력)

catalog_item.item_type은 기존 네 코드다. catalog_kind.id와 catalog_purpose.id는 각 축의 소문자 코드다. catalog_kind.item_type은 상위 1개다. catalog_item_kind의 (item_id, kind_id)와 catalog_item_purpose의 (item_id, purpose_id)는 각각 복합 기본키다. 전자는 item_type까지 두 부모와 각각 대조한다. V3의 catalog_item(id,item_type) 고유 인덱스는 이 외래키를 지원한다. 역방향 인덱스는 선택 분류부터 공개 항목을 찾는다. catalog_term(item_id,term)은 직접 작성한 별칭이다. 원본 공개 여부와 권리·근거·판본·검증일·지역 및 조건은 catalog_item에 남긴다. 미확인은 null 또는 빈 조건으로 보존한다. 검수 예시는 실제로 조회할 수 있는 공개 term에서 선택한다. [검수 설계](../reports/Catalog-Discovery.md)

## 09.2 · 보유 자산 관리

V4__asset_details는 asset에 manufacturer, model, version, edition, plan_name, possession, subscription(미확인 NULL), item_id와 archived(기존 행 false)를 추가한다. catalog_item.id와 동일한 utf8mb4_0900_as_ci 외래키로 삭제를 제한한다. 같은 모델은 여러 행을 허용한다. revision은 JPA 버전이며 membership과 request_receipt는 보존한다.

## 09.3 · 환경 구성과 공유 역할

V5는 environment.task_data와 relation_data를 JSON 배열로 추가한다. 이전 환경은 빈 배열로 읽고 기존 revision과 membership은 유지한다. Task는 name, conditions, assetIds이며 미확인은 conditions=[]다. 방향 관계는 fromAssetId, toAssetId, kind로 한정한다. 멤버별 현재 역할은 membership.role_name에만 저장한다. 환경 단위 잠금 안에서 소유 범위와 멤버를 검사한다. JSON 내부 참조의 무결성은 서비스가 검사하므로 직접 SQL로 구성을 변경하지 않는다. 연결 해제는 작업과 무관한 참조를 보존하고 해당 자산 ID와 양 끝 관련 관계만 제거한다.

## 09.4 · 현재 환경 상태 조회

환경, 목적, membership, 자산을 MySQL REPEATABLE READ 단일 읽기 트랜잭션에서 조합한다. 작업·조건과 관계는 V5의 task_data 및 relation_data에 저장된 방향과 순서를 유지한다. 현재 값은 별도 테이블로 복제하지 않는다. 환경 revision은 구성 변경의 기준이고 자산 revision은 모델·버전·보유 정보와 보관 변경의 기준이다. 연결된 보관 행도 포함한다. 다른 작업 공간은 환경, 연결 및 자산 조회에서 각각 제외한다.

## 09.5 · 현재 환경 분석

V6__analysis_inputs.sql은 asset.charges에 JSON 배열과 environment.evidence에 JSON 객체를 허용한다. 이전 행의 NULL은 각각 미입력과 근거 없음이다. 자산별 청구 일정을 환경마다 복제하지 않는다. 명시적 무료는 확인한 금액 0으로 입력한다. paymentKey는 계정·카드 번호가 아닌 계약별 별칭이며 동일 회차를 함께 참조할 때만 같은 값을 사용한다. 결제일과 소비량의 십진 문자열 정밀도, 단위 및 출처를 보존한다.

판정 근거는 조회 당시 환경과 각 참조 자산의 revision, 대상과 조건·결과·근거·다음 확인·규칙 버전, 확인일·판본·지역·권리·자료 구분을 담는다. 구성 변경 뒤 이전 순번을 자동으로 새 대상에 적용하지 않는다. V1~V5 유지. 분석 이력과 실제 결제 수단은 저장하지 않는다.

## 09.5 · 호환성 근거 적용 범위

V6 environment.evidence의 proofs 원소에 선택 속성 coverage를 둔다. 키는 연결된 실제 자산 UUID, 값은 근거에 기재된 model과 versions다. 원본 모델·버전에서 자동 복사하지 않는다. 이전 행에는 이 값이 없어도 조회할 수 있다. 기존 데이터 갱신과 스키마 이관은 없다.

## Phase 09.6 · 변경 계획

V7 change_plan의 기본키는 id다. workspace_id와 environment_id는 환경 복합 외래키로 삭제를 제한한다. name과 id는 목록 정렬에 사용한다. revision은 계획 버전이다. body JSON에 환경·자산 기준값, 변경안, 후보 출처·조건·예정 비용과 결정을 저장한다.

## Phase 09.7 · 유지안과 변경안

V8__plan_comparison.sql은 plan_comparison에 id, workspace_id, plan_id, plan_revision, recorded_at과 JSON 검사를 거친 inputs·result를 저장한다. 작업 공간·계획·저장 후 수정 번호 조합은 유일하다. 계획 삭제는 외래 키로도 제한한다. 기존 결정 JSON의 comparisonId로 당시 결과를 찾는다. 계획 및 요청 기록과 같은 직렬화 트랜잭션에서 삽입하고 기존 행을 수정하지 않는다. V1~V7 유지.

## 비교 근거와 결제 회차 · [09.7.7](../reports/Phase-09.7.7.md)

V8 plan_comparison.inputs와 result.snapshot의 directSharing은 자산 ID별 공유 환경 ID·역할, 직접 사용한 작업의 조건·참여 ID, 직접 관계의 양 끝 ID·종류와 이웃 표시 정보다. 다른 환경 전체의 revision이나 간접 작업은 저장 기준에서 제외한다. result 양안의 cost.rows는 입력 자산과 회차, 원래 input 및 출처를 유지한다. 합산 키는 paymentKey와 due이고, 행의 개수로 합산 여부를 추정하지 않는다. 구 결과는 이력 그대로 읽는다. 최신 결정은 해당 plan_revision의 비교 ID와 연결한다. 스키마 변경과 기존 행 갱신은 없다.

## 09.7.8 · 직접 근거 저장과 원본 회차

plan_comparison.inputs 및 result.snapshot의 directSharing[자산 ID][].neighbors[]는 기존 관계·표시명·역할과 해당 시점의 model, version, status(owned·archived)를 남긴다. 진행 중인 이전 규칙 결과는 갱신 전 결정에 사용하지 않는다. 새 자산 정보로 예전 입력을 덮지 않는다. 과거 행의 필드 누락은 허용한다. Jackson의 이전 기록 읽기, 최신성 판정, 새 분석 저장을 구분한다. 신뢰도 점수·가입 정보·전체 이웃 revision은 추가하지 않는다.

양안 cost.rows[].input.quantity는 원본 소수 문자열이다. 결제 회차의 대표 선택은 원문 동률 해소 순서, 같은 청구의 충돌 검사는 수치 동등성 기준을 사용한다. 예컨대 0원 10쪽과 20쪽은 두 conflict로 보존되며 확인한 다른 계약만 반영된다. 기존 스키마·마이그레이션 V8 유지. [MySQL 검증](../reports/Phase-09.7.8.md)

## 09.7.9 · 읽기 시 구성하는 공유 변경 설명

[검수 근거](../reports/Phase-09.7.9.md). plan_comparison.inputs.directSharing과 반환한 result.snapshot이 당시 기준이다. 환경·자산의 최신 작업과 관계는 소유 범위 안에서 CurrentConfiguration.directUses가 가져온다. 이전 입력을 현재 환경에서 역산하지 않는다. 공유 환경 ID와 자산 ID로 묶고 관계 끝점 ID로 직접 상대를 나눈다. 자산과 역할을 연결하는 membership, environment의 task_data·relation_data, asset의 모델·버전·보관 값과 대조한다.

작업에는 고정 ID가 없다. 같은 항목은 건수만큼 상쇄하고, 같은 이름 안에서 참여 집합·조건이 한 쌍으로 정해지는 경우부터 대조한다. 이름 한 쌍만 남은 경우 두 필드를 독립적으로 확인한다. 불명확하면 제거·추가로 나눠 변경 이력을 추측하지 않는다. 방향 관계도 같은 끝점 쌍의 원본만 우선 일치시킨다. 남은 기존·현재 행이 여러 개라 하나로 정해지지 않으면 추가와 제거를 표시한다.

sharedChanges는 계획을 읽을 때 계산하는 자료다. 신규 컬럼·테이블 또는 변경 이벤트가 아니다. 갱신 시 과거 비교 행은 유지하며 다음 분석은 다음 plan_revision으로 별도 저장한다. 저장된 영수증이 다루는 과거 응답은 재조회 시점의 최신 값으로 사용하지 않는다. 기존 revision과 거래 원자성은 그대로다.
