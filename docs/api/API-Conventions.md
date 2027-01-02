# 개인 REST 초안

[openapi.yaml](openapi.yaml)의 x-phase 08 작업 8개와 09.1 작업 3개가 현재 실행 계약이다. [추적표](Endpoint-Matrix.md)의 후속 작업은 별도 승인 대기다. JSON 요청의 공백 정리·유형·범위·날짜 검사는 DTO에서, 소유·근거·비용·판정은 서버 서비스에서 수행한다. 오류는 [코드표](Error-Codes.md)를 따른다.

목록은 q 부분 검색과 허용 필터, sort=name 또는 id, 동률 id 순, limit 기본 20과 Next-Cursor로 이어간다. 결과 없음은 200과 빈 배열이다. 단건은 응답 DTO, 생성은 201, 삭제는 204다. PATCH는 필수값 전체와 전달한 선택 필드를 갱신한다. 빈 구성 작성은 가능하며 변경 분석에는 기준 자산이 필요하다. 생성 시 받은 ETag 또는 최신 GET의 ETag를 수정·연결·비교·적용 시 If-Match로 보낸다. 연결 해제 후 재조회한다. POST 요청 키는 작업 공간·행동별로 관리한다. 응답 유실 시 같은 요청 키를 유지하며 적용의 재시도 판정은 버전 검사보다 앞선다.

S03에서 환경 기준 4에 교체 후보와 전환비를 넣고 비교 시작 2027-01-01, 종료 제외 2027-07-01을 전송한다. 월 2만원씩 매월 1일과 전환 3만원이면 두 비용은 120000과 30000이다. 파일 형식 근거가 빠지면 tasks에 미확인 사유를 담고 canApply=false로 응답한다. 관계 호환은 compatible, conditional, incompatible, unknown이고 작업은 met, unmet, unknown이다. 금액 누락은 missing과 부분합에 남긴다.

제거·교체·갱신에는 기존 대상이 필요하다. 추가·교체는 보유 참조 또는 후보 중 하나를 받는다. 보류는 사유·다음 확인 사항을 받고 재개 후 다시 분석한다. 유지·취소는 종료한다. 관측 변경에는 실제 새 상태·이유가 필요하며 정정은 원 결과와 사유를 받는다. 소유자는 서버가 결정한다. 비밀값·실계정·시리얼·결제 수단은 전송하지 않는다. 외부 연동은 별도 승인과 이용 조건 확인 후 어댑터로 격리한다.

## Phase 08 재시도와 동시 저장

- 같은 페이지에서 경로·직렬화한 본문·수정 기준이 같은 POST의 결과가 불확실하면 같은 Idempotency-Key를 쓴다. 응답 유실·5xx 후 다른 양식을 제출해도 기존 키를 유지한다. 성공 또는 4xx가 확정되면 해당 키를 버린다. 새로고침·탭 종료·다른 기기에서는 목록부터 확인한다. DELETE는 If-Match를 사용하며 응답 유실 후 다시 조회한다.
- 서버는 작업 공간과 작업별로 키를 구분한다. 자산 등록과 환경 생성은 별개이고 연결은 환경 ID별로 구분한다. 같은 키의 DTO와 기준을 비교하여 최초 성공 응답을 재사용하고 다른 입력에는 409 KEY_REUSED를 반환한다. 요청 기록과 저장은 함께 커밋하거나 롤백한다. 성공 기록의 자동 만료는 없다.
- 환경 이름은 같은 작업 공간 안에서만 유일하다. 생성 중 MySQL의 중복 키 오류(1062)는 409 INVALID_STATE다. 오래된 기준은 409 STALE_BASE다. 다른 작업 공간의 대상과 존재하지 않는 대상은 동일한 404다. 오류의 X-Request-Id를 조회 근거로 사용한다. 다음 행이 있을 때만 Next-Cursor를 발급하고 다음 페이지에서도 필터와 정렬을 유지한다.

## 09.1 · F03 탐색

기본 경로는 /api/v1이다. 3개 GET은 로그인·작업 공간 선택·보유 데이터·요청 키·수정 기준 없이 사용할 수 있다. 단건과 목록에서 동일한 Item을 돌려준다.

| 경로 | 입력 | 결과 |
|---|---|---|
| /catalog/items | q는 이름 또는 모델·버전의 리터럴 부분 문자열, type은 유형 id와 일치 | 200 Item 배열. q와 type은 AND다. %와 _도 일반 문자다. |
| /catalog/items/{itemId} | 정식 UUID | 200 Item 한 건. 비공개와 없는 ID는 같은 404다. |
| /catalog/categories | q는 유형명 또는 영문 코드 부분 검색 | 200 Category 배열. id는 physical·software·ai·service 중 하나다. |

양쪽 목록은 sort=id 기본 또는 name 오름차순이며 동률은 id 순이다. q는 공백만 있는 값과 100자 초과를 거부한다. 검색 조건이 없으면 q를 생략한다. limit은 기본 20, 1~100이며 다음 행이 있을 때만 Next-Cursor에 마지막 반환 행의 id를 보낸다. 검색 화면은 한 페이지 3건과 이름순을 명시한다. 예: GET /api/v1/catalog/items?type=physical&q=SL-&sort=name&limit=1 다음에 같은 조건으로 cursor를 덧붙인다. 표본은 UUID, 유형은 유형 코드를 커서로 사용한다. 필터나 정렬을 바꾸면 첫 페이지에서 다시 시작한다.

빈 결과와 끝 이후는 200과 []다. 잘못된 식별자·유형·정렬·범위, 중복 또는 지원하지 않는 질의는 400이다. 현재 조건에서 보이지 않는 유효한 기준 행은 404다. 실패 시 Error와 X-Request-Id를 제공한다. 권리 미확인 초안은 이름 검색, 상세와 커서 조회에서 모두 제외한다. 쓰기, 소유권 이전과 계획 변경을 제공하지 않는다.

### F03 탐색

[OpenAPI](openapi.yaml)의 type, kind, purpose는 반복 쿼리 키다. 값 하나는 기존 type 호출과 같다. 카탈로그의 선택 코드는 대소문자를 구분하고 같은 값은 하나로 본다. q는 이름, 모델·버전, 관련어 전체 문자열에서 공백과 대소문자를 무시한 부분 일치다. 같은 축 OR, 다른 축 AND이며 type이 지정되면 모든 kind의 parent가 type 중 하나여야 한다. GET /catalog/categories?view=explore는 탐색 메타데이터를 단독 조회한다. 기존 배열 응답은 view를 생략해 받는다. [설계](../reports/Catalog-Discovery.md)

## 09.2 · 보유 자산 관리

자산 PATCH는 앞의 일반 규칙에 대한 예외다. 한 필드 이상 전달하며 생략은 유지, 선택값 null은 해제한다. name·type은 해제할 수 없다. itemId는 공개·동일 유형만 새로 지정한다. PATCH와 DELETE는 If-Match 필수(누락·형식 400, 타 범위 404, 오래된 기준 409 STALE_BASE). 변경 시에만 revision을 올린다. 보관 후 현재 기준 재보관은 204, 수정·새 연결은 409 INVALID_STATE다. POST의 동일 키는 최초 응답을 재생하며 다른 입력은 409다. 상세는 최신 GET을 사용한다.

## 09.3 · 환경 구성과 공유 역할

PATCH /environments/{environmentId}는 최신 단건 ETag를 If-Match로 받고 200 본문과 새 ETag를 반환한다. name과 purpose는 필수다. roles는 기존 연결에 대한 부분 변경이며 생략·빈 배열은 유지한다. tasks와 relations는 각 목록을 보낼 때만 교체한다. 빈 배열은 전부 해제하며 null은 400이다. 작업의 conditions가 비면 미확인으로 둔다. assetIds는 환경에 연결된 ID만 허용한다. fromAssetId → toAssetId와 kind를 합쳐 동일 방향·유형 중복과 자기 참조를 차단한다. 보관된 자산의 기존 참조는 유지하되 다른 작업이나 관계로 새로 연결할 수 없다. 작업 이름은 보관 참조를 대조하는 기준이다. 조건 변경은 가능하다.

형식·중복 400, 소유 범위 밖 또는 미연결 404, 중복 이름·새 보관 참조·오래된 기준 409. STALE_BASE에는 currentRevision을 포함한다. 목록 순서나 실제 값이 바뀌면 한 번만 revision을 증가시킨다. 같은 값으로 다시 저장하면 유지한다. 기존 POST와 연결·해제 경로는 계속 사용한다.

## 09.4 · 현재 환경 상태 조회

GET /environments/{environmentId}?view=current는 GET /assets/{assetId}와 같은 Asset 필드를 참조별로 제공한다. references에는 이 환경의 역할과 다른 환경의 식별자·이름·역할(shared)만 함께 담는다. 연결이 없는 환경은 200과 references=[]다. 잘못된 view는 400, 소유 범위 밖은 404다. 실패 시 이전 응답으로 대체하지 않는다.

수정 시에는 기본 GET의 ETag를 그대로 사용한다. 현재 상태는 Cache-Control: no-store를 사용하고 ETag를 발급하지 않는다. 환경 revision만으로 공유 자산의 변경을 알 수 없기 때문이다. 같은 환경을 대조할 때 environment.id와 revision, 자산 ID별 revision을 함께 확인한다. 배열 순서를 식별자로 사용하지 않는다. 다른 환경의 표시 이름·역할은 이 기준에 포함되지 않으므로 연결 정보는 조회 시 다시 읽는다.

## 09.5 · 현재 환경 분석

기준 경로는 /api/v1/environments/{environmentId}다. GET /compatibility는 방향 관계, GET /fulfillment는 작업과 직접 영향(각각 task, impact) Finding 목록이다. q, sort=id 또는 name, limit(1~100), cursor 및 Next-Cursor를 사용한다. GET /costs?start=2024-01-01&endExclusive=2024-04-01은 두 날짜를 필수로 받는다. 잘못된 날짜와 역전·동일 기간은 400, 다른 작업 공간은 404다. 모두 저장된 상태만 읽는다.

현재 구성과 세 응답의 Analysis-Base가 같을 때만 조합한다. 기준은 환경 ID·revision과 정렬된 자산 ID·revision이다. 다른 공유 환경의 표시 역할과 작업은 직접 조회 시 다시 읽는다. 분석 응답을 If-Match 값으로 쓰지 않는다. PATCH 환경에서 name, purpose, evidence를 함께 보내며 tasks, relations, roles와 분리한다. evidence는 environmentRevision, 연결 자산 전체의 assetRevisions, proofs 배열이다. R:i는 관계, T:i:j:assetId는 작업·조건·자산이다. 인덱스는 0부터 시작한다. 모든 근거를 함께 교체하며 빈 배열로 지운다. 오래된 기준은 409다.

자산 POST 및 PATCH는 charges를 받는다. 생략 시 기존 결제를 유지하고 빈 배열은 해제한다. 자산 수정은 If-Match 기준이다. due는 실제 또는 확인된 예정일, amount는 회차 금액(usage는 단가), quantity는 포함량을 뺀 청구 수량, unit은 동일한 과금 단위다. 금액·수량은 십진 문자열이다. status가 complete면 기간 합계, partial이면 확인한 부분, suspended면 통화 혼합으로 전체 합산 보류다. knownKRW 외에 exactKRW와 roundedKRW를 문자열로 제공한다. missing과 rows에는 빠진 항목·중복·충돌·이력·회수·출처를 구분한다.

## 09.5 · 호환성 근거 적용 범위

근거 입력에서 source.edition은 문서 판본이다. evidence.proofs[].coverage는 자료가 적용되는 자산 UUID별 {model, versions}이다. R:i는 출발·대상 두 자산을, T:i:j:assetId는 지정 자산 하나를 정확히 포함해야 판정에 쓴다. 두 자산의 범위를 맞바꾸거나 한쪽만 입력하면 미확인이다. 작업 공간에 연결되지 않은 ID, null 원소와 두 개 초과는 저장 시 400이다. 이 필드가 없는 예전 근거도 읽을 수 있지만 출처·버전·근거 문장만으로 자동 승인하지 않는다.

모델은 앞뒤 공백 제거 후 대소문자와 접미사를 보존한다. 버전은 선택적 v/V와 1~8개의 숫자 구간(각 1~12자리)을 허용한다. 없는 뒷자리는 0이다. 단일 2.5, =2.5.0, [1,2), (1,2], >=1.5 <2, >1 또는 <=3 형태를 사용한다. 비교 연산자와 숫자를 붙이고 두 경계는 공백으로 나눈다. 범위 밖, 알 수 없는 접미사나 와일드카드, 모순된 범위는 미확인이다. 같은 필수 요구의 명시적 판정이 충돌하면 미확인이다. 별도 요구의 검증된 필수 실패는 P05를 따른다.

## Phase 09.6 · 변경 계획

생성과 결정 POST는 Idempotency-Key를 사용한다. 수정·삭제·결정은 계획 ETag를 If-Match에 전달한다. baseRevision은 환경 버전이며 공유 자산과 보유 후보 버전도 대조한다. PATCH에서 refreshBase를 명시해야 기준을 갱신한다. 직접 입력·카탈로그 비용은 candidate.charges, 보유 후보 예정 비용은 proposedCharges에 둔다.

## 09.6.2 · 표시와 저장 경계

기간 비용 응답의 자산 표기는 조회 기준 구성의 이름과 ID로 조합한 전체 키와 대조한다. 화면용 이름과 비용 확인 상태는 저장하지 않는다. 계획 편집 행의 React 키는 변경 요청에 포함하지 않는다. 검수 서버의 plans/new는 HTML 경로이며 API 허용 범위는 그대로다.

## 09.6.2 · 추가 검수

가상 편집의 비활성 후보와 행별 캐시는 클라이언트에만 둔다. 선택된 변경만 기존 계약으로 보낸다. 23개 계약의 응답 자료는 검증 보고서에서 안내한다. [실행 기록](../reports/Phase-09.6.2.md)

## Phase 09.7 · 유지안과 변경안

POST /api/v1/plans/{planId}/analysis에 If-Match와 Idempotency-Key를 보낸다. start와 endExclusive, 선택적 deductRecovery와 endedPayments만 입력한다. 201의 planRevision과 ETag는 비교 저장 직후 계획의 수정 번호다. 같은 요청 재전송은 최초 응답을 돌려준다. 이후 결정은 최신 계획 ETag와 새 요청 키를 쓴다. keep은 최신 유효 comparisonId를 요구한다. 조회 시 none·valid·expired·historical과 계획 상태를 함께 확인한다. 보류 중 유효한 기록도 결정에 쓸 수 없고 재개하면 다시 비교한다.

## 09.7.2 · 비용 상세 자산명

Comparison의 cost.rows[].asset은 원래 이름과 구분자( · ) 및 전체 도구 ID를 합친 값이다. baseline.tools와 proposed.tools에서 대조하며 변경안에 유지되는 제거 대상의 결제는 baseline.tools에서 찾는다. 검수용 자료 생성 시 이름을 정리한 뒤 원래 ID로 키를 구성한다. 직렬화된 응답 전체에 임의 식별자 치환을 적용하면 연결이 끊어진다. [실행 결과](../reports/Phase-09.7.2.md)

## 09.7.3 · 비교 요청 오류 안내

POST /plans/{planId}/analysis의 연결 실패와 HTTP 응답을 분리한다. 400은 조건 수정, 409는 직접 다시 조회, 405는 읽기 전용 제한, 5xx는 재시도를 안내한다. 상태 코드와 알려진 코드만 문구 선택에 쓴다. 결과가 불확실하면 동일 입력과 revision의 기존 요청 키를 유지한다. [Chrome·API 기록](../reports/Phase-09.7.3.md)

## 09.7.3.1 · 비교 기준 충돌

계획 쓰기의 409 STALE_BASE는 해당 조회 결과를 유지 결정에 사용할 수 없다는 신호다. 조건 복원과 오류 안내 해제로 차단을 해제하지 않는다. 최신 조회 성공 시 서버 상태와 비교 유효성을 다시 판단한다. 다른 충돌 코드는 기존 정책을 따른다. [Chrome 시험 결과](../reports/Phase-09.7.3.1.md)

## 09.7.4 · 결정 사유와 최신 기준

분석 및 keep 결정의 409 STALE_BASE·INVALID_STATE 수신 시 최신 기준 재확인을 표시하고 유지 선택을 잠근다. KEY_REUSED는 저장된 비교의 유효성을 바꾸지 않는다. keep에는 comparisonId와 선택 사유만 action과 함께 보내며 nextCheck는 제외한다. defer는 사유와 다음 확인을 요구하고 resume·cancel은 기존 선택 입력을 허용한다. [09.7.4 검증](../reports/Phase-09.7.4.md)

## 09.7.5 · 같은 요구의 양안 검토

계획과 기준 환경의 revision이 같아도 공유 자산의 작업이 달라지면 최신 비교 입력은 달라질 수 있다. 이때 분석 409 INVALID_STATE와 STALE_BASE의 경로를 구별한다. 전자는 이번 공유 시험에서 differences가 비어도 stale·expired가 됐다. 방향 관계는 스냅샷 입력의 출발·종류·도착과 변경 대상을 대조한다. 같은 작업명은 T 요구 슬롯과 근거 적용 자산이 확인될 때만 대응한다. [시험과 경계](../reports/Phase-09.7.5.md)


## 09.7.6 · 비교 응답 검수와 결정 연결

비교 POST의 canApply는 변경안의 평가 대상 요구와 후보의 추가 확인 조건에 대한 판정이다. 작업 성공이나 실제 적용을 실행하는 명령이 아니다. 판정 근거와 판본은 저장된 snapshot으로 확인한다. 비용 미확인 또는 통화 혼합은 별도 cost.status와 확정 차이 null로 표시한다. 과거 분석을 현재 조회로 다시 계산하지 않는다.

- 조회한 계획의 state와 validity를 함께 확인한다. 결정 저장에는 최신 계획 수정 번호를 사용하고 유지 결정의 comparisonId에는 최신 유효 결과의 ID를 보낸다. 이후 계획 revision이 더 커져도 종료 결정의 기록은 당시 분석을 가리킨다.
- 공유 결제 회차는 결제 키와 발생일로 대조한다. 공유 도구의 연결을 끊어도 다른 환경의 계약을 종료하지 않는다. 영향 응답은 직접 작업과 연결된 환경까지 읽는다.
- [실제 계약·상태·비용 경계 검수](../reports/Phase-09.7.6.md). 명세와 저장 형식은 그대로다.

## 09.7.7 · 비교 유효성 및 비용 행

[검증과 예시](../reports/Phase-09.7.7.md). 분석 규칙 P05-P08/09.7.7의 snapshot.directSharing은 입력 자산 ID와 보유 후보 ID별 공유 환경·역할·직접 작업과 바로 인접한 방향 관계를 담는다. 작업 이름만 같아도 조건이 다르면 이전 기준으로 결정할 수 없다. 표시용 shared와 candidateSharing을 식별 키로 사용하지 않는다. 기본 revision 차이가 없어도 validity=expired일 수 있다. 기존 기록은 원래 규칙과 결과로 읽고 진행 중 만료 건은 기준 갱신을 검토한 뒤 다시 분석한다. 과거 결정은 재계산하지 않는다.

Cost.rows[].input은 원래 Charge다. due는 회차의 실제 날짜, input.due는 처음 입력한 기준일이다. amount는 산출 가능한 회차액이며 category로 포함 여부를 판단한다. 혼합 통화는 suspended, 근거 부족은 unknown, 충돌은 conflict로 해당 회차의 전 행을 보존한다. 통화가 섞이면 원화 전체 차이는 보류한다. 별도 정상 회차는 독립 합산한다. 구 기록에는 새 두 필드가 없을 수 있다. 경로와 저장 요청 규약은 같다.

## 09.7.8 · 같은 회차와 공유 기준

- 분석 규칙 P05-P08/09.7.8. 응답 snapshot.directSharing의 neighbors에 model, version, status를 추가한다. 이전 결과의 누락은 당시 미기록으로 읽는다. 모델·버전·보관 상태가 달라지면 차이를 재확인하고 다시 비교한다. 목록 이름이 같아도 이전 비교 ID로 결정할 수 없다. 이웃 결제나 간접 관계는 전파하지 않는다. 구 규칙의 미결 건은 만료로 재판정하고 닫힌 결정과 원본 비용은 유지한다.
- 비용은 paymentKey·예정일별로 분류한다. 중복을 합산할 때 먼저 같은 자산·화폐·기존 근거 키·단가의 동률을 해소한다. 이어 출처 판본·지역·URL, 종류, 기준일, 단위, 수량 원문 순으로 비교한다. 누락값은 뒤로 보낸다. 이 순서는 신뢰 판정과 무관하다. 같은 회차의 included 표시는 대표 한 행에만 붙고 input은 원본 그대로다. 금액과 수량은 문자열 표기와 무관하게 십진수로 비교한다. 단가가 0이어도 수량이 다르면 conflict다. 확인할 자료가 부족한 경우 unknown, 다른 통화가 있으면 suspended 판정이 우선한다.
- [실행 증거와 수정 전후 비교](../reports/Phase-09.7.8.md). 요청 필드·경로·권한·If-Match·요청 키는 유지한다.

## 09.7.9 · 공유 기준 변경 내역

[검수와 실제 응답](../reports/Phase-09.7.9.md) · [Plan.sharedChanges](openapi.yaml). GET /api/v1/plans/{planId}의 보조 내역이다. differences와 함께 올 수 있다. 서버는 저장 시점과 조회 시점 자료를 비교한다. 소비자는 필드 존재나 개수로 유효성·결정 가능 여부를 판단하지 않는다. 만료와 재분석, 허용 결정을 위한 기존 state·validity·revision·comparisonId·재시도·소유권 계약을 그대로 쓴다. 읽기에 대한 부가 설명이며 변경 쓰기 요청에 전송하지 않는다.

| 항목 | 계약 |
|---|---|
| target | assetId × environmentId × 필요 시 neighborId. 이름은 표시용이다. 같은 이름의 연결은 합치지 않는다. |
| field | environment, role, neighborRole, name, model, version, status, relation, task, conditions, participants, taskOrder, sharing. 역할의 주체는 공유 자산과 직접 이웃을 구분한다. |
| action | changed, added, removed, unrecorded. 미기록은 변경 사실이 아니다. 추가·제거의 해당 없는 쪽과 구분한다. |
| before, after | text 또는 task 전체 또는 relation 전체. 작업 순서는 text에 1부터 센 위치와 task를 함께 담는다. 값이 있는 객체에서 text만 null이면 당시 해당 값이 비어 있었다. 없는 쪽은 null일 수 있다. |
| 구 규칙 | 공유 구조가 없으면 sharing만 미기록으로 알린다. 이웃의 모델·버전·상태가 없었던 규칙은 그 부분만 미기록 처리한다. 종료·새 초안·기준 교체 뒤에는 과거 결과를 새 계획 차이로 사용하지 않는다. |

API는 저장 당시 작업의 conditions·assetIds와 관계의 fromAssetId·kind·toAssetId를 제공한다. 방향은 원래 끝점의 순서다. 삭제된 직접 관계는 저장 당시 값으로 읽는다. 한 단계 밖 자산의 세부 정보와 이웃의 청구는 추가하지 않는다. 같은 revision이라도 공유 상태가 달라질 수 있어 계획 화면에서 저장 가능한지 다시 확인한다. 기준 갱신 성공만으로 유지 결정을 허용하지 않는다.
