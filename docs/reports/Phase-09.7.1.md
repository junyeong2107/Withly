# Phase 09.7.1 · 비교 조건 복원

기준 a6a87bea1ceff28317234bc5844d776aa8d943e3 · [P03](../planning/Phase05-Features-and-Policies.md) · [T05 외부 표본](https://bikes-tract-thru-roland.trycloudflare.com/environments/be025056-189f-4003-ae98-640e9687a8a3/plans/0052bcd3-d9e7-4a67-a35f-41d00a853eb9)

Chrome에서 회수액 false → true → false, 종료 확인 true → false → true 후 각각 불일치 안내 1개, 유지 버튼 0개를 재현했다. 기존 changed가 최초 변경만 기억했다. 사용자가 가정을 검토하고 원래 판단으로 돌아올 때 재저장을 요구하지 않도록 Comparison.jsx가 현재 입력과 요청을 하나로 관리한다. 시작·종료 날짜와 차감 여부, 종료 확인 키 집합을 대조한다. 생략한 차감과 결제는 false와 빈 목록으로 읽는다. 기존 계획 ID와 revision 기반 화면 갱신을 재사용한다.

## 제2절 Chrome 판정

| 검수 | 판정과 근거 |
|---|---|
| 저장 조건과 일치 | 통과. ID가 있는 comparable/valid에서 허용 |
| 불일치와 복원 | 통과. 두 날짜와 차감, 월·연 결제 두 건을 각각 변경하면 안내와 차단. 저장 순서와 다르게 복원해도 즉시 해제. 새로고침 없이 쓰기 0건 및 계획 전체 GET 동일 |
| 미생성·만료·과거 및 제한 상태 | 통과. comparable/none, comparable/expired, draft, deferred/valid, stale, kept 및 cancelled/historical에서 차단 |
| 처리 중 | 통과. 동일 조건의 분석 응답을 보류하고 계산 안내와 차단 확인 |
| 실패 | 통과. Chrome에서 HTTP 503을 두 번 주입했다. 일치 시 허용, 불일치 시 안내와 차단 유지. 기존 계획과 결과 전체 일치 |
| 새 성공 | 통과. 격리 MySQL에서 새 ID와 차감 true 확인. 유지 요청의 comparisonId, If-Match와 요청 키를 대조하고 kept 재조회. 분석 세 번과 결정 한 번만 전송 |

기존 HTTPS 게이트에서 프론트 빌드만 교체했다. Chrome에서 진입 문서 일치 및 두 체크박스 각각 복원 후 안내 0개, 버튼 1개를 확인했다. 최초 계측에서 검수 모드 조회 HEAD까지 쓰기로 집계해 실패했다. GET·HEAD를 조회로 분류한 뒤 저장 요청 0건, 분석 경로 POST·PUT·PATCH·DELETE 405 확인. [09.7 소유권·재시도 근거](Phase-09.7.md)를 재사용했다. 원격 CI 미실행.

## 재현

아래 JSON을 .tmp/states971.json으로 저장한다. 격리 가상 API와 해당 API를 사용하는 쓰기 UI, 읽기 전용 표본 게이트 순서다. PowerShell에서 $env:WITHLY_SYNTHETIC='yes' 설정 후 node tests/e2e/comparison-restore.cjs 18969 15971 16301 .tmp/states971.json 실행.

    {"valid":"/environments/be025056-189f-4003-ae98-640e9687a8a3/plans/0052bcd3-d9e7-4a67-a35f-41d00a853eb9","kept":"/environments/2570a900-7e45-49be-92e5-984c73830dac/plans/65db7c9a-c055-485a-ae01-1b9688f4775b","deferred":"/environments/6684471d-734a-4a88-b5eb-c564f715d829/plans/a29c3bf8-2185-4d8d-bf70-58e5d37cb7de","expired":"/environments/6cf1caba-6c3c-4447-aeb1-d5d90fdc88da/plans/29865648-63f2-4628-9968-28bd6d511876","stale":"/environments/67d13723-343d-4788-8c09-9da942bb8172/plans/374d0cd6-b710-4f97-b102-973ac2a5c208","cancelled":"/environments/00c816e4-c805-4ea9-b2c9-916bc7871caf/plans/1dd41372-27a6-4477-bbd7-78347e5942f3","draft":"/environments/60acbae4-f048-4c8e-95ca-c0f6dc82c57a/plans/606d1941-482d-4388-9759-1c67345853cd","none":"/environments/58e4d280-958c-474a-beb5-3b09a4e9b2d0/plans/165a1784-91bb-4e1e-b3ee-125ed7464e1e"}
