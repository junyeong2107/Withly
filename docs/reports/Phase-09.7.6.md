# Phase 09.7.6 · 유지안과 변경안 최종 검수

> **후속 정정** · 재검수에서 S05·I01·I04·A06·C02·C03의 누락을 확인했다. 아래는 당시 실행 기록이다. [09.7.7 최종 판정과 재현 자료](Phase-09.7.7.md)를 우선한다.

**결론 · 비교 단계 종료 준비 완료, 사용자 판단 대기.** 필수 30건을 충족했다. 기획 승인과 실제 적용은 다른 절차다. 이 기록은 변경 승인이나 실행 성공을 부여하지 않는다.

## A. 검수 기준

- 검수 대상 [6c9abca5f6258b1c690fff1d75abf46cb9a89697](https://github.com/junyeong2107/Withly/commit/6c9abca5f6258b1c690fff1d75abf46cb9a89697), main. [기준 CI](https://github.com/junyeong2107/Withly/actions/runs/53121888191)의 headSha를 git rev-parse HEAD와 대조했다. 검수용 변경은 전용 시험과 문서뿐이다. [고정 정책](../planning/Phase05-Features-and-Policies.md)의 F04~07 및 P03·P05~P10, [요구](../planning/Phase03-User-Requirements.md)의 R03~06, [사용 흐름](../planning/Phase04-Service-Strategy.md), [절차](../development/Acceptance-Criteria.md)를 사용했다.
- 현재 문서 도구를 교체하면 제출 조건을 유지할 수 있는지, 계약이 남는지, 다른 환경의 교정 작업까지 확인해야 하는지 사용자가 판단하는 상황이다. 단가를 모르는 계약, AI 사용량과 실제 형식 지원의 불확실성을 서로 구분한다. 초안·비교·결정 저장까지만 검수했다. 실제 적용과 생애주기, SEC-01~09, 10단계 전반 안정화, 09.8 구현을 제외했다.
- Windows PowerShell, Node 24.15.0. 격리 주소 127.0.0.1:18969, Spring Boot 4.0.10, Java 21.0.9, MySQL 8.4.10(33962, QA 전용 withly_dev). Flyway 8개 검증 후 V8 유지. QA 기동 기록 reboot97.log의 Flyway와 서버 시작, 전용 가상 인스턴스 mysql.log의 ready 항목에서 확인했다. 15976은 이 API를 사용하는 격리 화면이며 공개 게이트와 분리했다. Chrome 159.0.8154.113, 390×844 터치. 시험용 사용자 근거만 입력했다.
- 신규 검수 식별자는 아래 응답 ID 앞 8자리다. 재현 때마다 새 가상 자료를 생성하므로 기대값은 실제 생성한 ID와 비교한다. 개인 자료·원시 요청 키·접속 키를 제출하지 않는다. ID가 없는 로그 행은 직전 분석의 결정 또는 환경 정보다. 계획 revision과 환경 revision을 별도로 비교했다.
- 순서: 승인 표와 서버 분기 및 화면 판정 경로를 읽고 이 파일에 조건과 예상 판정을 먼저 기록했다. 기존 시험 및 CI를 비교해 기입할 행을 분리했다. 공급된 로그와 시험 코드의 차이는 아래에서 밝힌다. 전용 실행으로 빈칸을 채운 뒤 판정했다. A09~12·C03·S07은 남은 경계를 분리해 추가했다.

### 재현 방법

격리된 QA용 서버와 React 검수 프록시가 같은 가상 저장소를 조회할 때만 실행한다. 분석 성공 시 201과 저장 후 ETag, 계획 상세 GET 200, 결정 200과 수정 번호를 기존 비교 요청 도우미가 검사한다. Chrome의 응답은 브라우저가 API를 직접 읽으며 주입하지 않는다.

    $env:WITHLY_SYNTHETIC='yes'
    node tests/e2e/comparison-audit.cjs 18969 all .tmp/routes976-new.json
    node tests/e2e/comparison-audit-ui.cjs 15976 .tmp/routes976-new.json

실행한 개별 명령은 node tests/e2e/comparison-audit.cjs 18969 뒤에 gate, shared, snapshots, extra, edges를 각각 지정했다. 시험 생성 기록을 최신 비교 ID와 대조해 .tmp/routes976.json에 경로만 모은 다음 node tests/e2e/comparison-audit-ui.cjs 15976 .tmp/routes976.json을 실행했다. all 인자의 출력은 같은 경로 준비를 재현할 수 있도록 추가한 편의 기능이다. 개별 통과 시험 전체를 다시 돌리지 않았다. QA 서버에만 쓰는 스크립트이며 공용 HTTPS의 도메인을 인수로 받지 않는다.

### B 표의 경로

- [후보 투영·판정](../../backend/src/main/java/com/withly/changeplan/ComparisonEngine.java) project → projectInput → evaluate → check → run, [근거 규칙](../../backend/src/main/java/com/withly/analysis/Assessment.java) confirmed · assess · compatibility · task · fulfillment. 환경의 실제 필수 연결을 유지한 채 추가하는 경우와 기존 연결 자체를 바꾸는 경우를 분리했다. 타 자산 근거는 자동으로 계승하지 않는다.
- [비용](../../backend/src/main/java/com/withly/analysis/Costs.java)의 calculate, [공유 작업 수집](../../backend/src/main/java/com/withly/environment/EnvironmentAnalysis.java)의 input. 결제 키와 발생일을 함께 묶는다. 직접 참조 작업은 실제 연결 자산 ID로 필터링한다.
- [상태 전이](../../backend/src/main/java/com/withly/changeplan/PlanService.java)의 compare·view·edit·decide와 [격리 저장](../../backend/src/main/java/com/withly/changeplan/PlanRepository.java)의 record·latest. 같은 작업 공간과 같은 계획 안에서 revision이 가장 큰 비교를 반환한다. [계약](../api/API-Conventions.md)과 [공개 API 명세](../api/openapi.yaml)의 기존 동작을 따른다.
- [비교 화면](../../frontend/src/features/Comparison.jsx), [양안 표시](../../frontend/src/features/ComparisonPair.jsx), [판정 자료](../../frontend/src/features/Analysis.jsx) 및 [결정](../../frontend/src/pages/Plans.jsx). 판정·합산을 화면에서 새로 계산하지 않는다.

## B. 요구사항별 검수 매트릭스

**합격 기준을 고정한 시점**: 첫 분석 전 A01~08·I01~05·S01~06·C01~02·X01·U01~02에 대해 발생 조건과 기대 결과를 먼저 썼다. 저장 스냅샷, 비용 비교, 제약 안내, 직접 영향, UI 표시의 경계를 서로 다른 행으로 구분했다. 이후 A09~12와 C03·S07은 시나리오 표에서 누락될 수 있는 입력을 분리했다. 실서버 응답을 받아 본 뒤 기대 판정을 바꾼 항목은 없다. QA-01은 근거 개수에 대한 시험 작성 오류다.

**요청 경로**: /api/v1/environments/{environmentId}/plans → /api/v1/plans/{planId}/analysis → GET /api/v1/plans/{planId} → POST /api/v1/plans/{planId}/decisions. E3의 금액은 KRW. 버전과 입력 조건의 일치, 최신 유효 결과와 현재 계획 상태, 입력한 비교 조건을 함께 확인한다. 사건 실행과 유지 선택은 구별한다.

기호 순서는 **변경안 관계 · 필수 작업 · canApply**이다. true는 평가한 필수 조건의 차단 부재만 뜻한다. 미확인이 실제 비호환을 뜻하지 않으며, 비용이 없다는 결론으로도 사용할 수 없다.

| 검수 ID | 요구사항·코드 경로 | 발생 조건 | 기대 결과 | 실제 결과 | 증거 | 판정 |
|---|---|---|---|---|---|---|
| A01 | F05·07 P05·06 Assessment.assess·ComparisonEngine.check | 필수 관계와 작업 각각 근거 | 호환·충족·true | 관계 1개 통과, 작업 1개·대상별 증거 2개. 호환·충족·true, 비용 complete | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) gate 3a346242 · U01 | 충족 |
| A02 | P05 Assessment.compatibility | 필수 연결 실패 | 비호환·false | 비호환·미충족·false. 미해결 필수 조건 안내 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) gate bc8e73ad · U01 | 충족 |
| A03 | P05 Assessment.assess | 조건부와 미확인 각각 | 각각 false | a 조건부 호환·미확인, b 관계 증거 없이 미확인·미확인. 둘 다 false | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) gate 8a2dd410 / ad59dc32 | 충족 |
| A04 | P06 Assessment.task | 관계 통과, 작업 실패 | 미충족·false | 호환·미충족·false. 호환 판정만으로 작업 성공 처리하지 않음 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) gate 977d92ae | 충족 |
| A05 | P05·06 ComparisonEngine.projectInput | 교체·업데이트 | 변경 범위의 기존 근거 배제 | 기존 호환에서 두 경우 모두 미확인·미확인·false. 관계 근거 0, 작업 증거는 미변경 자산 1개만 보존 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) gate 64fa2d4c / 1b91f739 | 충족 |
| A06 | P07 ComparisonEngine.run | 단가 미확인·통화 혼합 | 판정 가능성과 비용 보류 독립 | 단가 누락 partial, KRW+USD suspended. 둘 다 deltaKRW=null, 호환·충족·true | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) gate b0def165 / 75ed1b65 · U01 | 충족 |
| A07 | P03 PlanService.decide | 적용 제한과 유효한 비교 | 유지 가능 | A02의 false 결과를 근거로 유지 결정 200, kept·2·historical, 결정의 비교 ID 일치 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) gate A02→A07 · U01 | 충족 |
| A08 | P05·10 Assessment.confirmed | 근거 범위 불일치 | 미확인 및 출처 보존 | 현재 버전 1.0이 [2,3) 밖. 미확인·미확인·false. 스냅샷에 지역 KR 보존 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) gate fc2bf370 | 충족 |
| A09 | P05·06 ComparisonEngine.project | 후보의 필수 형식 근거 미확인 | 기존 두 판정과 별개로 제한 | 호환·충족에도 후보 조건 확인 항목이 남아 false | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) extra 45fb0f25 | 충족 |
| A10 | F07 P06 Assessment.task | 작업의 자산 한쪽만 조건부 | 호환·작업 미확인·차단 | 호환·미확인·false. 작업이 조건부인 경우 충족으로 바꾸지 않음 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) extra 8b2d80a3 | 충족 |
| A11 | P05·10 ComparisonEngine.projectInput | 기존 보유 후보로 교체 | 다른 자산 증거 제외 | 다른 보유 ID 스냅샷 일치, 관계 미확인·false | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) extra 19c90982 | 충족 |
| A12 | P05·10 Assessment.assess | 동일 요구 상반 근거 또는 fixture만 존재 | 확정 금지 | 충족과 실패가 같은 요구에서 충돌하면 원문 둘을 보존하고 미확인. fixture만 있어도 미확인. 각 false | 신규 edges · conflict / sample | 충족 |
| C01 | P07 Costs.calculate | 경계·회수·부분합 | 기간 일치 및 최종 반올림 | T05 12만 대 3만, 차이 9만. 경계·윤일·이용량·예상 회수·중간 소수 120027.500→120028·회수 후 120018원 | 재사용 a6a87be · [기존 비교 시험](../../tests/e2e/comparison.cjs) lifecycle·boundaries / AnalysisTest · E1·E2 | 충족 |
| C02 | P07 Costs.calculate | 결제 정보 충돌 | 미확인 | 같은 회차에 100과 101원. 두 행 conflict, partial·전체 차이 null·true | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) gate cdf21db9 | 충족 |
| C03 | F06 P07 Costs.calculate | 사용량 누락·검수값·같은 키 다른 회차 | 확인분만 합산 | 확인분 100 + 같은 키 다른 날짜 50×2 = 200원. 명시적 무료 포함. 수량 누락 unknown, 검수 자료 fixture. 전체 차이 null·부분 −200 | 신규 edges · C03 | 충족 |
| I01 | P08 ComparisonEngine.project | 공유 자산 업데이트 | 타 환경과 직접 작업 표시 | 환경별 역할·직접 작업·관계 1개, 공유 역할과 작업 및 자산 자체 변경 검토 명시 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) shared update · U01 | 충족 |
| I02 | P08 ComparisonEngine.project | 제거·교체 | 해당 환경 연결만 변경 | 다른 환경 연결 유지, 기존 월 계약 유지. 제거는 비호환·미충족·false | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) shared remove / replace · U01 | 충족 |
| I03 | P07 Costs.calculate | 동일 회차와 다른 계약 | 회차별 중복 제거·별개 합산 | 날짜별 공유 청구 included 1 + duplicate 1, 별도 청구 included 1. 두 안 각각 240,000원 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) shared 세 변경 × 두 안 × 여섯 회차 | 충족 |
| I04 | P08 Assessment.fulfillment | 두 단계 연결 | 간접 영향 미확정 | 경유 자산과 그 전용 작업 외부 전송 제외. 간접 영향은 평가하지 않았다고 명시 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) shared 세 변경 · U01 | 충족 |
| I05 | P03·08 ComparisonEngine.run | 분석 전후 | 실제 두 환경·자산·결제 불변 | 환경 2건·자산 3건(청구 포함) 전체 GET 동일. 결정 0. 공유 계약 종료 입력 400 후 계획·원본 동일 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) shared originals·after | 충족 |
| N01 | F08·09 P03 | 적용·이력 | 별도 승인 | 결정 저장에서 종료. 실제 변경·사건 처리는 다음 승인 대상 | F08·F09 및 이번 지시 제3절 | 해당 없음 |
| N02 | P09·10 | 공개·보안·외부 수집 | 기능 범위 외 | 현재 비교의 소유권과 근거까지만 포함. 공개 서비스, 외부 수집·실측, SEC-01~09 별도 | P09·P10, F11~13 및 제3절 | 해당 없음 |
| S01 | P03 PlanService.compare | 연속 분석 | 최신 ID·revision·저장 입력 일치 | 비교 revision 1/2/6. ID 세 개와 최신 응답 전체·baseRevision 4·규칙·시각 확인 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) snapshots inspect | 충족 |
| S02 | P03 PlanService.view·decide | 만료·종료·과거 ID | 이전 결정 보존·잘못된 ID 거절 | 과거 ID 409, 유지 rev7은 rev6 분석을 가리킴. 유지 전후 실제 환경 동일. 기준 변경 후 종료 시점 기록 같음 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) snapshots 및 저장 GET | 충족 |
| S03 | P03 PlanRepository.record | 재시도와 실패 | 부분 반영 없음 | 강제 실패 500 후 비교·영수증 0, rev0. 동시 저장 201·409, 과거 키 재시도 후 2건 rev2. 새 실행에서도 분석·결정 재전송 결과 일치 | [격리 시험](../../backend/src/test/java/com/withly/SharedAssetTest.java) comparisonReceiptsRollbackAndCompete · E2 · S01 | 충족 |
| S04 | P09 PlanRepository.find | 타 작업 공간 | 존재 은닉 | 타 공간 가상 계획 조회·분석·결정·변경·삭제 404, 기존 소유 범위 보존 | [격리 시험](../../backend/src/test/java/com/withly/SharedAssetTest.java) planConflictsAreAtomicAndOwned · E2 | 충족 |
| S05 | P03 PlanService.view | 공유 조건 변경 | 만료 및 원본 보존 | 공유 작업만 갱신. 실제 분석 409 INVALID_STATE, stale·expired이며 기록과 기준 환경 유지 | [09.7.5 §A](Phase-09.7.5.md) 6c9abca · comparison-shared.cjs · E4 | 충족 |
| S06 | P03 PlanService.decide | 사유와 재개 | 보류·재검증·종료 전이 | 보류→편집→재개 후 만료, 신규 비교 후 변경·취소. 종료 후 재개 409. 결정 사유·다음 확인·시각 재조회 | 신규 API · [API](../../tests/e2e/comparison-audit.cjs) snapshots · 재사용 a6a87be · [기존 비교 시험](../../tests/e2e/comparison.cjs) states · E1 | 충족 |
| S07 | F04 P03 PlanService.view·decide | 실제 버전 변경 뒤 취소 | 변경 전 원본 보존·결정 제한 | 버전 변경 후 상태 stale·expired. 분석 409 STALE_BASE, 유지 409, 취소 rev2·historical. 종료 후 거절 시 GET 동일 | 신규 edges · S07 | 충족 |
| U01 | F04~07 Comparison | 적용 가능 표시·영향 | 근거와 저장값 일치 | 실제 저장한 8건의 양안 관계·작업 상태 대조. 허용·제약 문구, 적용 미실행, 출처, 두 비용 보류, 유지 종료, 공유 작업 범위 일치 | 신규 [Chrome](../../tests/e2e/comparison-audit-ui.cjs) · E5 | 충족 |
| U02 | F04 Plans | 충돌과 복구·반응형 | 입력·비교·상태 일치 시 유지 선택 | 유효성·재조회·중복 제출·같은 입력 복원·읽기 전용. UI 변경 후 11사례 × 8폭에서 조건 수정 시 차단·복원, 만료 및 종료 제한과 양식 확인 | E4 · 09.7.1~5 전용 Chrome | 충족 |
| X01 | P05·10 inputs | 후보 출처·유형 | 세 출처 네 유형 같은 근거 기준 | 카탈로그 가상·소유 후보·직접 입력 보존. software·ai 모두 작업 미확인, false. physical 교체·service 추가 동작 확인 | 재사용 a6a87be · [기존 비교 시험](../../tests/e2e/comparison.cjs) origins·equalRules·boundaries · E1, 신규 A11 | 충족 |


### 표별 실행 증거와 재사용 범위

### E1 · 비교 전용 HTTP 원본과 재사용 범위

- [실행 보고서 §2~4](Phase-09.7.md) · [고정 시험 소스](https://github.com/junyeong2107/Withly/blob/a6a87bea1ceff28317234bc5844d776aa8d943e3/tests/e2e/comparison.cjs) · [가격 검수](Phase-09.7.2.md) · [계획 검증](Phase-09.6.md). 저장소의 a6a87be부터 6c9abca까지 git diff에서 backend 변경 0개. 테스트 helper의 추가 결제는 기본값 []이며 호출 인수와 본문 검사를 유지했다. 이 범위 내 모델·비용·결정에만 재사용했다. UI 비용 소유자 표시는 [6022e6e의 기록](Phase-09.7.2.md)의 전용 API 및 Chrome 확인과 [6c9abca 양안](Phase-09.7.5.md) 이후 변경이 없다.
- [초안 경계](../../tests/e2e/changeplan.cjs)에서 중복·상충·보관·부적합 대상의 차단과 가상 편집 불변을 확인했다. [기존 계획 기록](Phase-09.6.md)과 09.7의 입력 검사에서 변경 없는 초안 분석 409, 의미가 없는 기간/결제 식별자, 결과 필드 입력 400, 비분석 초안만 제거 가능을 확인했다. 개별 계획 코드에서 비교·종료에 영향받는 경계는 09.7 이후 증거를 적용한다.
- 기존 origins의 카탈로그 kind=fixture, 보유 ID, 직접 입력 원본, 지원 종료·실행 관찰의 독립 표시, separateOutcomes의 실패와 누락 동시 표시와 작업 실패 및 T: 항목을 재사용했다. F05의 충돌은 이번 A12에서 실제 HTTP까지 확인했다. 숫자 버전 경계는 AnalysisTest.numericReleaseRanges의 비교기 직접 시험과 A08 HTTP를 함께 사용했다.

### E2 · SQL과 접근 범위

- [기준 실행 로그](https://github.com/junyeong2107/Withly/actions/runs/53121888191)는 같은 SHA의 통합 작업 success였다. Java gradlew clean test bootJar 실행과 MySQL 8.4.10 격리 스키마 구성, Node 12건, 계약 오류·버전 및 키 범위 로그를 확인했다. [워크플로](../../.github/workflows/phase08.yml)와 [기존 DB 시험](../../backend/src/test/java/com/withly/SharedAssetTest.java)의 해당 메서드, [직접 시험 보고서](Phase-09.7.md) 및 기존 MySQL 로그를 대조했다. 일반 CI 성공을 이번 전용 요청의 근거로 사용하지 않았다.
- comparisonReceiptsRollbackAndCompete는 영수증 기록 실패를 트리거로 일으킨 후 plan_comparison과 요청 영수증 0건, revision 0을 조회한다. 다음 성공 및 본문 충돌 후 두 키가 같은 revision에서 경쟁해 201과 409 하나씩, SQL 2건 및 revision 2를 검사한다. planConflictsAreAtomicAndOwned는 소유 범위 밖 가상 계획의 조회·분석·결정·편집·삭제를 실제 요청으로 호출한다. [분석 시험](../../backend/src/test/java/com/withly/AnalysisTest.java)은 숫자 버전 범위, 달력, 소수 정밀도, 출처 미확인 및 외화 예외를 검사한다. 09.7 전용 Java 작업 targeted97.log, grad97.log의 PASS, BUILD SUCCESSFUL을 기준 CI와 함께 확인했다. 기준 이후 변경 영향이 없는 범위다.

### E3 · 이번 격리 실행의 최소 발췌

기간은 2027-01-01부터 07-01 직전까지다. 입력은 가상 자산 두 개, 한 방향의 필수 관계 한 개, 두 자산을 함께 요구하는 제출 작업 한 개와 자산별 형식 근거다. 가격을 명시한 제3 도구의 가상 추가가 A01의 변경이다. 관계나 작업을 제거해 참을 얻지 않았다. 적용 후보의 형식 검증은 A09로 따로 차단했다. 개인 사용 자료가 아니며 가상 판정이 시장의 실제 지원이나 작업 성공을 보증하지 않는다.

새 비교 201 본문에서 ID, planRevision, 변경안 호환성과 작업 상태, canApply, 비용 상태 및 원화 표시액을 추렸다. 확인한 금액 칸이 0인 행도 status와 확정 차이 null을 함께 확인한다. C03 마지막 두 칸은 전체 차이와 부분 차이다. 각 행 계획은 기본적으로 별개다. A07만 A02를 사용했다.

    A01 3a346242 1 호환 충족 true complete 0
    A06a b0def165 1 호환 충족 true partial 0
    A06b 75ed1b65 1 호환 충족 true suspended 0
    C02 cdf21db9 1 호환 충족 true partial 0
    A05-replace 64fa2d4c 1 미확인 미확인 false partial 0
    A05-update 1b91f739 1 미확인 미확인 false complete 0
    A02 bc8e73ad 1 비호환 미충족 false complete 0
    A07 kept 2 historical
    A03a 8a2dd410 1 조건부 호환 미확인 false complete 0
    A03b ad59dc32 1 미확인 미확인 false complete 0
    A04 977d92ae 1 호환 미충족 false complete 0
    A08 fc2bf370 1 미확인 미확인 false complete 0
    A09 45fb0f25 candidate requirement false
    A10 8b2d80a3 [ '호환', '미확인', false ]
    A11 19c90982 owned candidate, no inheritance
    A12 conflict 6d45f793 [ '미확인', '미확인', false ]
    A12 sample d950712a [ '미확인', '미확인', false ]
    C03 baf664fe partial 200 null -200

공유 사례 ID / 유지안 원 / 변경안 원

    update / 6e43fbbf / 240000 / 240000 · replace / 48befd86 / 240000 / 240000 · remove / 7317a8a0 / 240000 / 240000

원고 제출 작업과 공유 환경의 원고 교정을 확인했다. 이웃 도구와 해당 도구만 사용하는 외부 전송은 직접 영향에 포함되지 않았다. 1월 31일·2월 28일·3월 31일·4월 30일·5월 31일·6월 30일을 양안에서 회차별로 확인했다. 매회 (20,000원 공유 청구 한 건 + 20,000원 별도 청구 한 건) × 6이다. 동일 결제와 발생일의 중복 한 건은 각 회차에서 제외한다. 제거와 교체는 지급 종료가 아니며 종료를 요청에 넣어도 공유 중인 계약은 400을 반환했다.

계획 plans/d0b8e1be에서 GET 결과와 POST 결과 전체를 대조했다.

| 단계 | 계획 revision | 최신 ID 앞자리 | 유효성·기록 |
|---|---:|---|---|
| 최초 분석 | 1 | e22b8b88 | valid. 확인 원본은 별도 보관 |
| 종료일을 8월 1일로 변경 | 2 | 68e6caf0 | valid. 이전 키 재전송은 1번 결과를 반환하고, GET은 2번 그대로 |
| 보류 | 3 | 68e6caf0 | deferred·valid. 조건 확인과 판본 2 저장 |
| 편집 및 재개 | 4 → 5 | 68e6caf0 | 두 상태 모두 expired. 유지 요청 409 |
| 다시 비교 | 6 | 52312155 | valid. 이전 입력을 복원해도 새 ID. 스냅샷 동등 |
| 유지 | 7 | 52312155 | historical. 결정 revisions 3·5·7. 자산 갱신 뒤에도 종료 당시 전체 조회 일치 |

별도 읽기 GET에서 기간·기준 4·결정 3개의 시각·보류 사유와 확인 항목·마지막 결정의 ID 및 사유를 추가 대조했다. 규칙 P05-P08/09.7.1은 당시 저장 규칙이다. 유효성은 계획 revision과 동일한 숫자만으로 정할 수 없다. 보류의 경우 결과가 유효해도 결정을 재개해야 하고, 종료는 당시 결과를 참조한다. S07은 다른 초안으로 자산 1.0→1.3 뒤 실패 시 새 revision·결정·가상 비교를 덧붙이지 않는지 검사했다.

    S07 plans/3acf8767 STALE_BASE expired cancelled 2

### E4 · 동일 경로 근거만 재사용

| 근거 | 소스와 대상 | 재사용 이유 |
|---|---|---|
| [09.7.1](Phase-09.7.1.md) f179449 | [입력과 복구](../../tests/e2e/comparison-restore.cjs) | 날짜·회수·종료 선택 복원 시 쓰기 0. 이후 차단 상태는 09.7.4와 09.7.5로 따로 대조 |
| [09.7.3](Phase-09.7.3.md) 7307656 | [전송 실패와 재조회](../../tests/e2e/comparison-errors.cjs) | 연결·상태별 안내·201 유실 후 동일 키 재생. 실제 충돌 이후 차단은 후속 09.7.3.1에서 강화 |
| [09.7.3.1](Phase-09.7.3.1.md) ad24d4f · [09.7.4](Phase-09.7.4.md) a48b9c9 | [만료](../../tests/e2e/comparison-stale.cjs) · [결정](../../tests/e2e/comparison-decisions.cjs) | 유효 조회와 새 비교 시 복원, 사유만 전송, 서버의 다음 확인 항목 거부. 실제 결정 오류와 주입된 분석 오류를 구분 |
| [09.7.5](Phase-09.7.5.md) 6c9abca | [공유 충돌](../../tests/e2e/comparison-shared.cjs) · [폭과 조작](../../tests/e2e/comparison-widths.cjs) | 계획 1·환경 2 유지, 공유 작업 변경 후 서버 409 INVALID_STATE. 88개 폭 조합에서 가로 초과 없음. 화면과 요청 코드는 기준 이후 변경 없음 |

### E5 · 이번 Chrome 전용 확인

API에서 저장한 ID와 화면이 참조하는 계획을 대조했다. 아래는 순서대로 canApply, 계획 상태, 비교 유효성이다. 양안의 첫 관계·작업이 각각 딱 한 건이라는 조건을 두고 응답과 판정 문자열을 대조했다. A01에서 판정 근거를 열어 판본 1·지역 KR·2026-12-01·가상 검수 권리·[1,2) 적용 범위를 확인했다. A06의 두 보류 안내와 A02의 종료 당시 기록 및 유지 버튼 0개를 확인했다. 직접 영향의 공유 작업과 간접 미평가 문구는 세 변경에서 모두 확인했다. 판정 성공을 실제 적용 완료로 표시하지 않았으며 페이지 예외와 쓰기는 0건이다.

    Chrome 159.0.8154.113
    PASS A01 3a346242 true comparable valid
    PASS A02 bc8e73ad false kept historical
    PASS A06a b0def165 true comparable valid
    PASS A06b 75ed1b65 true comparable valid
    PASS A05-update 1b91f739 false comparable valid
    PASS I01-I05-update 6e43fbbf false comparable valid
    PASS I01-I05-remove 7317a8a0 false comparable valid
    PASS I01-I05-replace 48befd86 false comparable valid

## C. 결함 및 실패 처리

| 결함 ID | 재현·원인 | 수정 범위 | 수정 전후 결과 | 회귀 시험 | 상태 |
|---|---|---|---|---|---|
| QA-01 | gate 첫 실행이 comparison-audit.cjs:69에서 3 !== 2로 중단. 분석 엔진은 자산별 작업 근거 두 개 외에 그 작업의 연결 근거도 포함했다 | 앱은 유지하고 작업 대상 T: 두 개와 관계 근거를 구분해 검사. 관계 및 작업 수·판정·출처 확인 유지 | 동일 입력 조건의 새 가상 표본에서 두 작업 근거와 관계 판정 확인. 첫 실패를 최종 실행에 합산하지 않음 | gate A01~08, 변경 대상 근거 배제 A05 | 시험 오류 해결 |
| ENV-01 | 최초 API 로그의 UTF-16LE 내용을 UTF-8로 열어 Chrome 경로가 0건으로 집계됨 | 시험 원본 인코딩을 지정하고 저장 결과 ID와 대조했다. 다음 실행용 경로 내보내기 추가 | 저장된 비교 17건을 다시 생성하지 않고 그중 8개의 URL을 브라우저로 검증 | U01 | 해결 |
| ENV-02 | 격리 MySQL에 별도 CLI로 버전을 보조 확인하려다 SQL 1045 거절 | 계정 변경·추가 로그인 없이 실제 서버 기동 및 DB 검증 로그 사용 | Spring Boot의 Flyway와 MySQL 자체 버전 기록 확인. 별도 CLI로 원시 테이블을 덤프하지 않음 | GET 원본 대조·E2 | 환경 한계 기록 |

적용 코드 결함은 이번 범위에서 발견되지 않았다. 중간 실패와 시험 자료는 실행 순서대로 01(중단), 02(gate), 03(shared), 04(snapshots), 05(extra), 06(edges), ui로 분리했다. 로컬 임시 파일 대신 위 표와 로그 발췌 및 전용 시험을 판정 근거로 유지한다. 저장 응답 자체와 최종 조회를 대조했고 전달 과정에서 요청 키와 원문 가상 본문을 공개하지 않았다.

### 비교용 증거를 보존하는 범위

후보와 현재 자산은 다른 ID로 다룬다. A05의 기존 1.0과 변경 1.1은 둘 다 [1,2) 안에 있지만 첫 자산의 근거는 사라졌다. A01의 통과는 이미 연결된 두 자산의 작업과 관계를 그대로 둔 채 별도 역할을 추가한 사례에 한정된다. 새 후보가 모든 역할에 쓸 수 있다는 추정은 하지 않았다. S03·S04의 기존 근거는 응답을 조작한 프런트 검증이 아니라 MySQL과 서버의 경계 검증이다. U02의 상태 주입 결과는 서버 통과 수에 포함하지 않는다.

## D. 잔여 검증

| 검수 ID | 미충족·미검증 사유 | 시도한 내용 | 잔여 조건 | 후속 처리 |
|---|---|---|---|---|
| 필수 ID 전체 | 없음 | 위 표에 실행 수단을 구분했다 | 미판정 항목 0건 | 사용자 종료 검토 |
| N01 | 이번 승인 밖의 실제 변경 적용과 생애주기 | 결정이 환경을 변경하지 않음만 검증 | 승인된 적용·이력 기준 | 별도 개발 승인 후 |
| N02 | 외부 원본 가격 검증·실계정·공개 권한·보안 | 가상 권리와 작업 공간 격리까지 확인 | 별도 보안 및 공개 기준 | 추후 승인 범위 |
| ENV-02 | 추가 SQL CLI 접근 불가 | API 원본·Flyway·전용 SQL 롤백과 경합 시험 근거 대조 | 독립 물리 행 덤프가 필요할 때 별도 QA 계정 제공 | 이번 필수 범위 외 |

### 실행 해석의 경계

C01에 대해 I03·C02·C03이 신규 경계 사례다. 2027년 1월의 월말 청구가 2월에 눌린 뒤 3월 말일로 복원됐다. 이번 로그에서 명시한 2027년은 가상 요금 기간이며 사용자 실제 결제 정보와 관련이 없다. S01~02는 서버가 저장한 최신 결과와 수신 당시 응답 전체, 최초 요청의 재전송, 결정 기록을 확인한 시험이다. 모든 과거 결과를 ID로 개별 조회하는 공개 GET은 F09 범위에 남아 있다. A05는 이전 버전과 새 버전 모두 가상 근거의 판본 범위 안에 있어도 작업 이력이 자동 승계되지 않는지를 검증한다.

## E. 최종 판정

| 분류 | 수 | 근거 |
|---|---:|---|
| 신규 직접 검증 | 23 | A01~12, I01~05, C02~03, S01·02·07, U01 |
| 기존 직접 근거를 포함한 검수 | 7 | C01, S03~06, X01, U02. S06 및 X01은 신규 관찰도 포함 |
| 판정 합 | 충족 30 / 부분 충족 0 / 미충족 0 / 미검증 0 / 해당 없음 2 | 제외 2건은 통과 수에 포함하지 않음 |

**09.7 종료 준비 완료.** 사용자의 최종 판단이 필요하다. 이 결론은 구독 해제나 교체 실행을 보증하지 않는다. 사용자는 교정·제출 도구를 공유한 상태에서 비용을 확인하지 못했더라도 조건 충족 여부를 별도로 읽고, 변경이 제한돼도 유지 결정을 남길 수 있다. 검수용 정보만 이용했으며 새 의존성·API·마이그레이션·프론트 배포 변경이 없다.

- 변경: [API](../../tests/e2e/comparison-audit.cjs), [Chrome](../../tests/e2e/comparison-audit-ui.cjs), [기존 비교 시험](../../tests/e2e/comparison.cjs)의 기존 HTTP 도우미 내보내기, 이 문서, [기술 메모](../api/API-Conventions.md), [계획](../../ROADMAP.md), [변경 기록](../../CHANGELOG.md). 승인된 전문 근거의 상태만 갱신했다.
- 기존 [읽기 전용 사이트](https://bikes-tract-thru-roland.trycloudflare.com/)는 HTTPS 200, 진입 문서 SHA-256이 기존 dist975와 일치했다. HTML이 참조하는 JS 2개 및 CSS 1개도 외부 HTTPS에서 받아 각각 로컬 SHA-256과 일치함을 확인했다. [비용 표본](https://bikes-tract-thru-roland.trycloudflare.com/environments/be025056-189f-4003-ae98-640e9687a8a3/plans/0052bcd3-d9e7-4a67-a35f-41d00a853eb9)의 읽기 범위를 유지했다. 신규 쓰기 표본은 격리 DB에만 있다.
- 전용 시험과 기준 일반 CI를 구별했다. 이 기록의 신규 커밋은 로컬에만 보존한다. 이 커밋의 원격 CI는 미실행이다. 09.8 진입은 승인 대기다.
