# Phase 09.7.5 · 비교 근거와 작은 화면의 양안 검토

기준 a48b9c9 · [기존 승인과 결정 회귀](Phase-09.7.4.md) · [결함별 기준](../development/Acceptance-Criteria.md) · [가상 검수](https://bikes-tract-thru-roland.trycloudflare.com/)

## A. 실제 비교 INVALID_STATE · 통과

1. 이전에는 분석 쪽 INVALID_STATE를 브라우저에서 주입했다. 공유 환경이 바뀌어도 열어 둔 화면의 계획과 실제 환경 revision만으로는 다른 작업에 대한 영향을 알 수 없다.
2. PlanService.compare의 differences가 먼저 기본 revision을 본다. view가 분석 당시 입력과 현재 입력을 비교한다. EnvironmentAnalysis는 연결 자산별로 다른 환경의 역할과 작업까지 포함한다. 이 차이가 있으면 stale이 되며 compare의 blocked()가 409 INVALID_STATE를 반환한다.
3. 기존 서버와 결정 규칙을 유지하고 미입증 요청만 실제로 시험했다. 가상 자료를 두 환경에 연결한 후 비교를 한 번 저장해 유지 가능 상태를 열었다. 공유 환경의 교정 작업만 추가해 계획 1, 기준 환경 2, 참조 자산 전체 값을 유지하고 공유 환경만 1에서 2로 갱신했다.
4. 실제 Chrome에서 저장 조건 그대로 다시 비교했다. 응답 주입 없이 POST analysis의 If-Match 1, 요청 키 존재, HTTP 409 및 INVALID_STATE를 확인했다. 기준 차이 목록은 비었고 최신 GET은 stale·expired였다. 이전 결과와 결정 목록을 대조했고 실패 직전·직후 계획 및 두 환경, 자산의 전체 조회 JSON이 같았다. 서버 코드 변경 없이 기존 오류 경로를 입증했다.
5. 날짜 변경·복원 후 차단 유지. 이어진 KEY_REUSED와 503, 상세 GET 503만 주입했다. 차단과 양안 기록 보존, 성공 조회 후 만료 판정과 차단을 확인했다. [09.7.4 실제 유효 조회·재비교·유지 충돌 시험](Phase-09.7.4.md)은 동일 상태 코드와 요청 처리 경로에 변경이 없어 재사용했다. 신규 201의 ID·저장 응답 및 유효 상태는 이전 근거, 조건 불일치와 복구는 이번 8폭 조작으로 대조했다.
6. 전용 comparison-shared.cjs는 기준 빌드와 최종 빌드(390px)에서 PASS real analysis 409 INVALID_STATE, plan/base/shared 1 2 2와 PASS input restore, KEY_REUSED, 503, reload and unchanged history를 출력했다. 외부 공개 DB에서 충돌을 만들지 않았다.

## B. 모바일 비교 · 개선 전후

1. 360px Chrome에서 동일한 종료 확인 예시를 조회했다. 수정 전 유지안과 변경안의 첫 기간 금액 시작점은 2170.86px와 2978.81px였다. 차이는 807.95px였다.
2. 기존 760px 이하 CSS가 유지안 전체와 변경안 전체를 한 열에 배치했다. 구성이나 증거가 길수록 먼저 읽은 숫자·판정을 기억해야 했다.
3. 승인된 화면 언어를 재사용했다. 금액과 같은 요구의 판정은 한 줄에서 각각 대조하고, 세부 결제·출처와 직접 영향은 필요할 때 연다. 제약은 표시만 변경하고, 명시된 자산 관계와 저장된 요구를 확인할 수 있을 때만 정렬하는 것이다.
4. 동일 360px에서 양안 금액의 세로 차이는 0px였다. 120,000원, 30,000원, 기간 차이 90,000원을 확인했다. 합산 보류 및 확인된 비용 없음은 구분했다. 기존 결제 분류, 원화 표시, 정수 반올림과 증거는 공용 표시 요소를 사용했다.
5. Node 전용 5건: 동일 이름 제거와 별도 추가, 도구 순서를 바꾼 업데이트, 역방향 관계와 뒤섞인 응답, 동일 작업명 근거, 누락과 미확인. 최초 양쪽에서 동일 객체를 재사용한 시험이 한쪽을 누락시켰다. 사용 여부 집합을 양쪽으로 분리한 후 통과했다. 경계 3건 통과. 루트 실행 때의 상대 경로 ENOENT를 frontend 기준으로 바로잡았다.
6. 가상 표본 10개 및 격리 저장 1개 × 8폭 = 88개 Chrome 확인. 최초 가상 연간 코드 annual이 실제 계약과 달라 yearly로 수정했다. 펼침 중 바뀌는 선택 목록은 매회 첫 닫힌 요약을 실제 탭하고 열린 수를 확인하도록 수정했다. 최종 빌드에서 문서 넘침 및 검사한 요소의 잘림 0건. 내부 ID 노출, 쓰기, 페이지 예외 0건.

| 폭 | 양쪽 금액 시작 y(px)¹ | 본문·요약 최소(px) | 측정 수 |
|---|---|---|---|
| 360 | 74 / 74 | 14 | 11 |
| 390 | 73 / 73 | 14 | 11 |
| 430 | 73 / 73 | 14 | 11 |
| 768 | 112 / 112 | 14 | 11 |
| 1024 | 111 / 111 | 14 | 11 |
| 1280 | 112 / 112 | 14 | 11 |
| 1440 | 111 / 111 | 14 | 11 |
| 1920 | 112 / 112 | 14 | 11 |

¹ 종료 확인 사례. 결과 첫머리를 뷰포트 시작으로 스크롤하고 반올림했다. 높이 844px, 1920에서 993px. Chrome의 CSS 뷰포트와 터치 입력 시험이다.

- 360·390·430에서 결제·역할·영향과 판정 자료를 탭했다. 양쪽 열이 겹치지 않고 각 쌍의 시작점이 일치했다. 기간 비용, 월간 6회, 회수 차감, 통화 보류 및 부분 비용을 확인했다. 호환성과 작업 판정은 실제 응답과 대조했다. 제거와 추가는 반대쪽 부재를 표시했다.
- 교체와 보유 추가가 섞인 동명 표본에서 기존 자산과 직접 입력 교체 후보, 공유형 자산이 다른 행에 표시됐다. 실제 공유 작업 ‘동시 검토’ 표시와 공유 환경 GET 불변을 확인했다.
- 768·1024·1280·1440·1920에서는 기존 두 열과 양쪽 결제 내역 열기를 확인했다. 모든 너비에서 저장 조건 수정·복원, 유지 선택과 사유 입력 후 닫기를 확인했다. 만료·보류·종료는 유지 선택 차단을 확인했다. 실제 유지 저장은 09.7.4의 불변 요청 검증을 재사용했다.

## 검수 경로 및 실행

- [기간 금액과 종료 확인](https://bikes-tract-thru-roland.trycloudflare.com/environments/be025056-189f-4003-ae98-640e9687a8a3/plans/0052bcd3-d9e7-4a67-a35f-41d00a853eb9)
- [추가와 반대 방향 관계](https://bikes-tract-thru-roland.trycloudflare.com/environments/4e5c73ed-45fc-46b5-a727-8c182e15d8b2/plans/4d534c80-f1f7-4194-8223-65252cfcc880)
- [업데이트와 필수 작업](https://bikes-tract-thru-roland.trycloudflare.com/environments/78b7b1c5-e954-491d-a351-89a9e548e297/plans/ef529c4b-5b66-4319-8728-c99ac5ad45b4)
- [제거 및 비용 확인 필요](https://bikes-tract-thru-roland.trycloudflare.com/environments/41da958d-743e-47b1-979e-d13f812dd419/plans/ad2e045e-cb0f-490c-9aca-b253c4528607)
- [통화 혼합](https://bikes-tract-thru-roland.trycloudflare.com/environments/afb70050-1972-47cd-bc27-cd0bd3a41df6/plans/530ec7aa-cced-4965-9e1b-5e659f8660c0)
- [부분 합계](https://bikes-tract-thru-roland.trycloudflare.com/environments/4bea4f16-04c7-4bc7-9fab-b9856d4dbdac/plans/b076613c-1963-4f44-9c15-3901b7359698)
- [기준 변경·만료](https://bikes-tract-thru-roland.trycloudflare.com/environments/67d13723-343d-4788-8c09-9da942bb8172/plans/374d0cd6-b710-4f97-b102-973ac2a5c208)
- [유지 종료](https://bikes-tract-thru-roland.trycloudflare.com/environments/2570a900-7e45-49be-92e5-984c73830dac/plans/65db7c9a-c055-485a-ae01-1b9688f4775b)
- [보류](https://bikes-tract-thru-roland.trycloudflare.com/environments/6684471d-734a-4a88-b5eb-c564f715d829/plans/a29c3bf8-2185-4d8d-bf70-58e5d37cb7de)
- [예상 회수 차감](https://bikes-tract-thru-roland.trycloudflare.com/environments/6e6d859a-da5a-467e-82f0-b554f20c8e69/plans/f598d46a-ac3e-430e-ac2c-779e1d6d314e)

공개 검수에서는 360px Chrome으로 기간·반대 방향·제거·만료·유지 종료 다섯 주소의 문서 바이트와 상세 열기를 확인했다. 분석 POST 405. 동일 검수 전용 게이트와 가상 저장소를 유지했다.

전용 실행. 격리 루프백 환경에서만 WITHLY_SYNTHETIC=yes. comparison-pairs.cjs 팩터리는 보유 후보와 동명 교체를 만들어 경로를 반환한다. samples975.json은 위 링크의 환경 경로를 아래 키에 순서대로 대응시키고 shared에 생성된 격리 경로를 넣는다.

    valid, conditions, os, removed, foreign, partial, stale, kept, deferred, recovery, shared
    node tests/e2e/comparison-shared.cjs 18969 15976
    node tests/e2e/comparison-widths.cjs .tmp/samples975.json 16305 15976 .tmp/stats975.json

frontend에서 node --test tests/boundaries.test.js tests/comparison-pairs.test.js. Vite 성공. 오프라인 가상 자료이며 실제 보유 환경과 실기기 Safari, 별도 사용자 가독성 평가는 미검증이다. 저장된 판정이 한쪽만 존재하는 예외는 전용 단위 시험으로 검증했다. 일반 CI는 이 전용 실행과 별도이며 푸시 이후 해당 SHA의 실행을 따른다.
