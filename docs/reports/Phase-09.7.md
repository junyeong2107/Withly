# Phase 09.7 · 유지안과 변경안 검수

기준 d8a7468 · 09.6.2 종료 및 09.7 승인. 범위는 F04~07과 P03·P05~10이다. [실행 계약](../api/openapi.yaml)과 [화면 기준](../design/design-system/Environment-Review.md)을 함께 본다.

## 사용자의 결정과 설계

같은 도구라도 문서 제출, 독서, 인쇄 등 목적에 따라 포기할 수 없는 역할이 다르다. 구독료가 낮아져도 제출 형식을 확인하지 못했다면 사용자는 지금 구성을 유지할 수 있어야 한다. 그래서 현재 도구도 다시 평가하고, 유지 결정과 변경안의 적용 가능성을 분리했다. 가상 변경은 소유 목록이나 공유 환경을 수정하지 않는다.

같은 입력에서 유지안과 변경안을 만든다. 기존 과금과 직접 입력 비용을 구분하고, 가상 연결 제거만으로 계약이 소멸하지 않는다. 명시된 종료와 회수 가정을 양안의 결과와 함께 보존한다. 기간은 시작 포함, 끝 제외다. 확정 차이는 유지안에서 변경안을 뺀 원화다. 부분 차이와 합산 보류는 비용 순위로 쓰지 않는다. 근거 부족과 필수 조건 실패를 함께 표시하고 직접 연결만 추적한다.

## 실행 근거와 판정

| 지시 범위 | 판정 | 확인한 결과 |
|---|---|---|
| 2 · 구성과 근거 | 충족 | tests/e2e/comparison.cjs의 driver, separateOutcomes, origins, equalRules. 추가·제거·교체·업데이트, 세 출처와 네 유형. T01 운영체제 갱신 후 드라이버 미확인. 인터페이스 실패와 드라이버 미확인, 조건부 호환 병기. T09 일반 소프트웨어와 AI에 동일 규칙 적용 |
| 2 · 비용 | 충족 | boundaries 및 기존 분석 시험. 월말·윤일·회차·사용량·회수·통화와 누락 확인. T05 2027-01-01부터 07-01 직전까지 20,000 × 6 대 종료 확인 후 30,000, 차이 90,000원. 필수 형식 미확인. 회수 5,500원을 차감한 별도 예시의 차이는 95,500원 |
| 3 · 상태 | 충족 | lifecycle, states와 Chrome. T04 보류·재개 후 재비교 및 취소, 별도 유지 종료. 오래된 결과와 다른 비교 ID 거절. 적용 제한 상태에서 유지 가능. 공유 기준 및 후보 변경 시 만료, 종료 기록 보존 |
| 4 · HTTP와 MySQL | 충족 | phase08.cjs의 계약 경로를 분리 실행해 24개 확인. SharedAssetTest.comparisonReceiptsRollbackAndCompete 및 계획 충돌 시험, 분석 시험. T07 타 공간 404, T08 충돌·저장 실패 롤백 후 재시도, 동일 키 재전송과 다른 본문 거절. 실제 자산·환경·결제·공유 연결 불변. 격리 MySQL 8.4 기존 V7에서 V8, 빈 스키마 및 8개 검증. 격리 Spring Boot 재기동 전후 유지 계획 전체 JSON 일치, 결정이 가리키는 비교 ID 동일 |
| 4 · 화면 | 충족 | comparison-ui.cjs에서 Chrome 키보드와 터치, 성공 응답 유실 후 재시도, 유지 결정 및 재조회. 최초 입력·비교·유지 기록 각 8폭. 드라이버·복합 조건·비용 누락·혼합 통화·기준 만료 추가 40회. 문서 너비와 뷰포트 일치, 비교 영역 가로 초과 0 |
| 5 · 검수 제공 | 충족 | 가상 전용 DB와 읽기 전용 게이트에서 21개 계획의 실제 DTO 및 Chrome 표시 확인. 기존 목록 첫 페이지만 대조해 누락으로 보였던 자료는 Next-Cursor로 끝까지 읽어 이전 조회 18건 대조 통과. 신규 유효성 필드는 별도 검사하고 취소안은 종료 후 차이 계산을 제외했다. 원본 DB 보존. HTTPS에서 정적 파일 7개 및 진입 문서 바이트 일치, T05·유지·기준 변경·제거 직접 조회, 분석 경로 POST·PATCH·PUT·DELETE 모두 405 |

## 수정 과정과 측정

가상 이름에 붙은 임의 식별자가 보여 새 검수 표본의 이름만 공개 복제본에서 정리했다. 제거된 역할은 분석 문구에 ‘(제거)’가 더해져 기존 명칭 변환이 실패했다. 변경안 확인 목록도 해당 이름과 역할을 대조하도록 고치고 Chrome에서 내부 번호가 사라졌는지 확인했다. 외부에서 제거안 상세를 펼쳐 8폭을 다시 확인했다.

| Chrome 너비(px) | 1920 | 1440 | 1280 | 1024 | 768 | 430 | 390 | 360 |
|---|---|---|---|---|---|---|---|---|
| 입력 중 각 안의 너비(px) | 610 | 610 | 566 | 451 | 336 | 387 | 351 | 324 |

격리된 가상 MySQL과 로컬 API에만 WITHLY_SYNTHETIC=yes를 설정한다. 저장소 루트에서 node tests/e2e/comparison.cjs <API포트>, node tests/e2e/comparison-ui.cjs <쓰기 가능한 로컬 프록시 포트>를 사용한다. 서버 시험은 backend에서 gradlew.bat test --tests "*SharedAssetTest.comparisonReceiptsRollbackAndCompete"로 선택한다. 모듈·계약 검사와 Vite 빌드를 수행했다. Vite의 Motion 모듈 지시문 경고가 남았다.

## [임시 읽기 전용 검수](https://bikes-tract-thru-roland.trycloudflare.com/)

목록에서 원하는 상태를 직접 연다. 가상 자료이며 조회 시점의 최신 입력과 저장된 분석 당시 구성을 구별한다.

| 확인할 내용 | 표본 |
|---|---|
| [T05 · 계약 종료 확인](https://bikes-tract-thru-roland.trycloudflare.com/environments/be025056-189f-4003-ae98-640e9687a8a3/plans/0052bcd3-d9e7-4a67-a35f-41d00a853eb9) | valid |
| [유지 결정](https://bikes-tract-thru-roland.trycloudflare.com/environments/2570a900-7e45-49be-92e5-984c73830dac/plans/65db7c9a-c055-485a-ae01-1b9688f4775b) | kept |
| [보류](https://bikes-tract-thru-roland.trycloudflare.com/environments/6684471d-734a-4a88-b5eb-c564f715d829/plans/a29c3bf8-2185-4d8d-bf70-58e5d37cb7de) | deferred |
| [재개 후 만료](https://bikes-tract-thru-roland.trycloudflare.com/environments/6cf1caba-6c3c-4447-aeb1-d5d90fdc88da/plans/29865648-63f2-4628-9968-28bd6d511876) | expired |
| [공유 자료 변경](https://bikes-tract-thru-roland.trycloudflare.com/environments/67d13723-343d-4788-8c09-9da942bb8172/plans/374d0cd6-b710-4f97-b102-973ac2a5c208) | stale |
| [취소](https://bikes-tract-thru-roland.trycloudflare.com/environments/00c816e4-c805-4ea9-b2c9-916bc7871caf/plans/1dd41372-27a6-4477-bbd7-78347e5942f3) | cancelled |
| [수정 후 초안](https://bikes-tract-thru-roland.trycloudflare.com/environments/60acbae4-f048-4c8e-95ca-c0f6dc82c57a/plans/606d1941-482d-4388-9759-1c67345853cd) | draft |
| [부분 합계](https://bikes-tract-thru-roland.trycloudflare.com/environments/4bea4f16-04c7-4bc7-9fab-b9856d4dbdac/plans/b076613c-1963-4f44-9c15-3901b7359698) | partial |
| [회수액 별도](https://bikes-tract-thru-roland.trycloudflare.com/environments/a3d9a2c0-7960-4df3-b6be-10928ca7cc53/plans/5c0a4c4d-dbf3-4eaf-9962-214d43079af9) | cash |
| [T01 · 운영체제 변경](https://bikes-tract-thru-roland.trycloudflare.com/environments/78b7b1c5-e954-491d-a351-89a9e548e297/plans/ef529c4b-5b66-4319-8728-c99ac5ad45b4) | os |
| [비호환과 조건부 호환](https://bikes-tract-thru-roland.trycloudflare.com/environments/4e5c73ed-45fc-46b5-a727-8c182e15d8b2/plans/4d534c80-f1f7-4194-8223-65252cfcc880) | conditions |
| [가격 누락](https://bikes-tract-thru-roland.trycloudflare.com/environments/48ad0581-1670-4ce6-8076-a6064e1ace0e/plans/655c4ac9-b5f6-473f-839c-54110acb81f3) | unpriced |
| [통화 혼합](https://bikes-tract-thru-roland.trycloudflare.com/environments/afb70050-1972-47cd-bc27-cd0bd3a41df6/plans/530ec7aa-cced-4965-9e1b-5e659f8660c0) | foreign |
| [필수 연결 제거](https://bikes-tract-thru-roland.trycloudflare.com/environments/41da958d-743e-47b1-979e-d13f812dd419/plans/ad2e045e-cb0f-490c-9aca-b253c4528607) | removed |
| [회수액 차감](https://bikes-tract-thru-roland.trycloudflare.com/environments/6e6d859a-da5a-467e-82f0-b554f20c8e69/plans/f598d46a-ac3e-430e-ac2c-779e1d6d314e) | recovery |
| [변경 없는 초안](https://bikes-tract-thru-roland.trycloudflare.com/environments/8bb9888d-07fc-4780-b76f-677a72bee07f/plans/d23a6e54-adc6-42c0-bedc-09df82f6c88c) | missing |
| [비교 전](https://bikes-tract-thru-roland.trycloudflare.com/environments/58e4d280-958c-474a-beb5-3b09a4e9b2d0/plans/165a1784-91bb-4e1e-b3ee-125ed7464e1e) | none |
| [재개](https://bikes-tract-thru-roland.trycloudflare.com/environments/caad9a73-ce1b-4157-86c4-2da63f4ffcc6/plans/0cc55897-d284-46ad-b9c7-d5eeb89de1c7) | resumed |
| [보류 중 수정](https://bikes-tract-thru-roland.trycloudflare.com/environments/d5d08c60-4995-4730-a67a-cbe33aacd9a1/plans/73f1bb39-3bc8-4c29-8de9-ded13f044ae6) | declined |
| [내용 수정](https://bikes-tract-thru-roland.trycloudflare.com/environments/e144935f-7e71-46b0-b337-42a421e40daa/plans/66636b18-11fb-416d-bbd3-f1618d76345e) | repeat |
| [통화 수정](https://bikes-tract-thru-roland.trycloudflare.com/environments/a5d65bf6-2ba2-49dd-b880-e072b28b49dd/plans/87096504-8eb9-4498-bf23-31169ce9d18e) | pair |

원격 CI와 사용자 독립 검수는 미검증이다. 실제 변경 적용과 과거 비교 단건 조회는 후속 범위다. 임시 터널과 로컬 서버가 실행 중이어야 한다.
