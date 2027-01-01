# Phase 09.7.4 · 결정 입력과 기준 표시

기준 ad24d4f · [결정 검수 화면](https://bikes-tract-thru-roland.trycloudflare.com/environments/be025056-189f-4003-ae98-640e9687a8a3/plans/0052bcd3-d9e7-4a67-a35f-41d00a853eb9) · [기존 기준 충돌 회귀 근거](Phase-09.7.3.1.md)

## 원인과 선택

사용자는 저장할 수 있는 결정과 과거 비교를 구별해야 한다. 09.7.3.1은 STALE_BASE만 차단했다. 서버는 결정 시점의 실제 기준이 달라지면 유지 검증 중 INVALID_STATE도 반환한다. 또한 결과 제목은 조회 당시의 validity만 읽어 차단 중에도 일치로 표시했다. 공통 결정 양식은 유지 요청에서 서버가 거부하는 다음 확인 사항까지 보냈다.

Plans.jsx에서 기존 조회 객체의 차단 표시를 needsReview로 확장했다. 409 STALE_BASE의 기존 처리와 비교 및 유지 요청의 409 INVALID_STATE가 같은 차단 경로를 사용한다. Comparison.jsx는 같은 값으로 결정과 제목을 함께 제어한다. 재조회 성공 전에는 당시 결과를 남기고 최신 기준 재확인을 요청한다. 서버의 저장 결과나 유효성 값을 임의로 변경하지 않는다. 유지 전용 양식에서 다음 확인 입력을 렌더링하지 않아 FormData에도 들어가지 않는다.

## 제2절 · Chrome과 격리 Spring Boot/MySQL

| 항목 | 판정 및 실행 관찰 |
|---|---|
| 비교 충돌 | 통과. 실제 다른 창의 저장 및 환경 변경으로 STALE_BASE 발생. INVALID_STATE는 Chrome 응답 주입. 버튼과 현재 기준 일치 문구가 사라지고 재확인 제목 표시 |
| 유지 충돌 | 통과. 양식을 연 뒤 실제 환경 목적 변경 시 INVALID_STATE, 다른 요청의 재비교 저장 후 STALE_BASE. 기존 양식을 닫고 유지 선택 차단 |
| KEY_REUSED | 통과. 실제 비교 요청에서 처음 발급한 키를 다른 revision에 재사용해 409 코드 확인 후 유지 가능. 유지 요청은 Chrome에서 해당 코드를 주입하고 사유 보존 및 닫은 뒤 유효 표시 확인 |
| 재조회 실패 | 통과. 계획 GET에 503을 주입해 편집 날짜와 기존 양안 내용, 차단 및 재확인 제목 보존. 입력 날짜 복원 후에도 차단 |
| 최신 상태 | 통과. 유효한 최신 조회에서 허용, 기준 변경 후 stale·expired에서는 차단. 새 비교 201 후 다른 ID와 저장 결과 전체 일치, 선택 가능 |
| 유지 양식 | 통과. Chrome에서 사유만 입력하고 POST 본문 전체가 action, reason, comparisonId 세 필드와 일치. 200 kept 확인. 같은 서버에 nextCheck를 넣은 직접 요청은 400 |
| 보류·재개·취소 | 통과. 보류는 두 항목 필수, 다음 확인 누락 시 실제 400. 재개와 취소는 두 항목 선택. 세 요청 모두 입력 두 개를 전송해 200과 deferred → comparable → cancelled를 확인 |

가상 전용 DB 연결 API와 로컬 쓰기 프록시에만 아래 명령을 실행했다.

    $env:WITHLY_SYNTHETIC='yes'
    node tests/e2e/comparison-decisions.cjs 18969 15975
    node tests/e2e/comparison-stale.cjs 18969 15975

Vite 빌드 성공. 공개 검수 게이트의 가상 DB 연결을 유지하고 외부 Chrome에서 수정 빌드 일치, 실제 405 쓰기 차단, 기간 복원과 유지 양식의 사유 단독 표시를 확인했다. 외부에서는 결정을 저장하지 않았다. 비교 INVALID_STATE와 유지 KEY_REUSED, 재조회 503은 Chrome 주입이며 각 코드의 실제 충돌 근거는 위 표의 다른 요청 경로에서 확인했다. 기존 서버 결정 검증과 API 계약은 그대로 유지했다.
