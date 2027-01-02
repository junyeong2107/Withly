# Phase 09.7.8 · 비교 기능 잔여 경계 검수

## A. 기준과 범위

- 기준 bf9016c1909995d93a470e83b85f61126ba7ff24 · [개별 결함 검수 절차](../development/Acceptance-Criteria.md) · [승인된 P03·P05·P07·P08](../planning/Phase05-Features-and-Policies.md) · [기존 검수 ID](Phase-09.7.7.md). 비교를 저장한 사용자가 두 계약의 근거와 무료 사용 한도를 구별하고, 작업 도구를 바꿀 때 바로 연결된 교정기의 현행 조건으로 결정하는 상황을 검수했다.
- 수정 전 기준 실행 파일과 수정 후 빌드에 같은 자료 생성기·기간·통화·순서를 적용했다. 각 사례의 ID는 새로 발급했다. Chrome과 HTTP에서 실제 저장값을 읽었고 응답 주입은 없다. Windows, Java 21.0.9, Spring Boot 4.0.10, MySQL 8.4.10, Flyway V8, Chrome 159.0.8154.113 터치 390×844. 기존 격리 DB 33977의 withly_dev와 시험 전용 withly_test만 사용했다.
- 샘플은 2027-01-01 이상 07-01 미만, 같은 청구 2건과 별도 정상 계약 55원, 변경안의 추가 후보 0원이다. 증거 URL은 example.invalid 가상 문자열이며 외부 자료를 수집하지 않는다. [결제·직접 연결 API](../../tests/e2e/comparison-boundaries.cjs) · [읽기 전용 Chrome](../../tests/e2e/comparison-boundaries-ui.cjs) · [계산 단위](../../backend/src/test/java/com/withly/AnalysisTest.java).

### 구현 전에 고정한 범위

1. P03은 실제 분석 입력이 달라졌을 때 이전 결정을 제한한다. P05는 모델과 버전 범위를 판정 조건으로 본다. P08은 변경 대상의 직접 관계와 공유 환경을 추적하며 연쇄 전파는 제외한다. 따라서 A를 수정하고 다른 환경에 A→B→C가 있을 때 B의 모델·버전·보관 여부는 재확인 대상이다. B가 보관되더라도 연결 및 기록을 보존하고, 보관을 비호환이나 삭제로 판단하지 않는다.
2. B의 결제는 A를 사용하는 기준 환경의 비용에 들어가지 않는다. B의 전체 revision, B 전용 작업이나 C의 모델 변경만으로는 만료시키지 않는다. 기준 환경 원래 자산과 보유 후보의 기존 revision 검증은 계속 적용한다. 09.7.7의 관계 양 끝·종류·역할·이름과 공유 작업의 조건은 유지한다.
3. 동일 결제 키·예정일은 기존 P07 그룹을 그대로 쓴다. D04는 산술 대표를 정하는 동률 처리에 한정한다. D05는 0원 × 10과 0원 × 20을 같은 사용으로 계산할 수 없다는 조건이다. 금액·통화·수량·단위·근거 확인이 선행하며 날짜 경계와 중간 정밀도, 확인분만 합산하는 정책은 유지한다.

### 재현 방법

프로젝트의 전용 시험 계정을 사용한다. 두 서버는 같은 격리 스키마에 연결하고, 수정 전·후 각각 18984 및 18985에서 루프백으로 실행한다. 비교 계획 URL 묶음은 새 파일을 지정한다. 기준 버전에는 신규 시험 파일 및 comparison-integrity.cjs의 공용 준비 함수만 가져온다. before는 잘못된 결과를 고정해 재현하는 모드다. pending은 거부 응답 확인 후 기준 갱신 직전에 멈춰 화면을 확인하는 전용 사례다.

~~~powershell
$env:WITHLY_SYNTHETIC='yes'
node tests/e2e/comparison-boundaries.cjs 18984 before .tmp/before978.json
node tests/e2e/comparison-boundaries.cjs 18985 after .tmp/after978.json
node tests/e2e/comparison-boundaries.cjs 18985 legacy .tmp/before978.json
node tests/e2e/comparison-integrity.cjs 18985 after .tmp/regr978.json
node tests/e2e/comparison-audit.cjs 18985 shared .tmp/shared978.json
node tests/e2e/comparison-audit.cjs 18985 gate
# Chrome은 같은 수정 JAR을 가리키는 로컬 열람 게이트로 한정한다.
node tests/e2e/comparison-boundaries.cjs 18974 after .tmp/review978.json
node tests/e2e/comparison-boundaries.cjs 18974 pending .tmp/pending978.json
node tests/e2e/comparison-boundaries-ui.cjs 16308 .tmp/review978.json renewed
node tests/e2e/comparison-boundaries-ui.cjs 16308 .tmp/pending978.json
# backend, 격리 시험 프로필
.\gradlew.bat bootJar test --tests '*AnalysisTest' --tests '*SharedAssetTest.comparisonReceiptsRollbackAndCompete' --tests '*SharedAssetTest.savedAnalysisUsesCurrentSharedRevisionsAndOnlyDirectReferences'
~~~

18974는 쓰기 가능 검수 준비 서버의 로컬 포트다. 외부 연결은 가상 자료 구성과 필수 시험이 끝난 뒤 GET·HEAD 전용 게이트로만 연결했다. Chrome의 유지 결정 차단과 자료 읽기는 별도로 확인했다. 전환 이후 외부 쓰기 시험은 데이터가 없는 거부 요청으로 제한했다. 개인 자료와 DB 원문, 키는 커밋하지 않는다.

## B. 영향 경로 검수표

동일 ID의 원래 필요조건과 증거는 [기준 매트릭스](Phase-09.7.7.md)를 유지한다. 같은 행의 ID가 여러 개이면 해당 직접 영향 공통 경로에 같은 판정을 적용한다. 새 경계 단언은 기존 ID의 하위 근거다.

| 검수 ID | 요구·경로 | 조건 | 기대 | 관측 | 증거 | 판정 |
|---|---|---|---|---|---|---|
| C05·D04a | P07 Costs.OCCURRENCE_ORDER | 판본·지역·URL 단독 및 복합 역순 | 같은 원본 한 건 합산 | 양안 모두 v1/KR/a, 155원 | E1 | 충족 |
| I03·D04b | 동일 입력 및 자산 간 회차 | 완전 동일 또는 별도 계약 | 1회 포함·중복 표시, 별도 계약 보존 | included 1·duplicate 1, shared 양안 240000원 | E1·E4 | 충족 |
| C02·D05a | Costs.sameNumber | 무료 수량 10/20 양방향 | 전부 충돌, 원본 유지 | partial, 2 conflict, 전체 차이 null | E1·E3 | 충족 |
| C05·D05b | 소수 동등성 | 10/10.0, 동일 회차 | 중복 1회 | complete 55원, 원본 표기 둘 유지 | E1·E3 | 충족 |
| C01·C03·C04 | P07 비용 경계 | 누락·통화 혼합·역순·정상 계약 | 확인분 합산 | unknown 및 suspended 각 2행, 다른 계약 55원 유지, 별도 일자 255원 | E4 | 충족 |
| A06 | ComparisonEngine.run | 입력 금액 없음 또는 이종 통화 | 호환·작업과 비용 차이 구별 | 625af50d partial, 76fb4f3b suspended, 둘 다 호환·충족·true | gate | 충족 |
| S05·S05a | P03 CurrentConfiguration.directUses | 직접 모델·버전·보관 변경 | 만료, 이전 결정 거부 | 3건 expired/stale, 결정 409, 갱신 후 새 비교 valid | E2·E3 | 충족 |
| S05b·I04 | P08 직접 범위 | C 모델, B 단독 결제 변경 | 유지 | valid 두 건, C·간접 작업 영향 제외 | E2·E5 | 충족 |
| S05c·S02 | P03 PlanService.view | 이전 규칙 결과·종료 기록 | 원본 유지, 진행 중 재판정 | 이전 19건 expired, keep 409. 종료 기록 kept/historical | E3·E5 | 충족 |
| I01·I02·I05 | P08 공유 변경 | 업데이트·교체·제거 | 직접 영향 표시와 실제 연결 유지 | 362cc797·334bee83·9acf99f8, 두 환경과 원본 자산·결제 동일 | E4 | 충족 |
| S01·S03·S07 | 저장·충돌 | 기준 갱신·재전송·롤백 | 과거 ID 유지, 충돌 시 결정 미저장 | E2 비교 1/3, 충돌 시 결정 0, 동일 응답 재시도와 롤백 성공 | E2~4 | 충족 |
| U01·U02 | 비교 상세와 결정 | 원본 확인·만료·갱신 | 서버 판정 일치 | Chrome 22개 경로에서 상태·상세·조작 대조 | E5 | 충족 |

### E1. D04·D05 실서버 결과

자산과 공유 환경을 준비하고 POST /api/v1/plans/{id}/analysis 201과 이어지는 GET /api/v1/plans/{id} 200의 최신 본문 전체를 대조했다. 각 셀은 입력 순서와 역순의 실제 비교 ID 앞 8자다. 동일 도구에 한 회차의 두 결제를 넣고 각각의 두 안에서 대표 원본 input과 원본별 입력·근거·분류 및 상태·합계를 단언했다.

| 조건 | 수정 전 | 수정 후 | 이전 → 현재 |
|---|---|---|---|
| 판본 v1/v2 | fc07f0bb / 2f98a76b | fb062f77 / 7269bf8f | 입력 첫 원본 → 고정된 v1·KR·/a · included+duplicate → included+duplicate |
| 지역 KR/US | 32f6846e / 82265251 | 54c5206a / 5460762a | 입력 첫 원본 → 고정된 v1·KR·/a · included+duplicate → included+duplicate |
| URL /a·/z | 7771684a / 34f5b821 | 36869ca4 / ecdb0432 | 입력 첫 원본 → 고정된 v1·KR·/a · included+duplicate → included+duplicate |
| 세 항목 동시 | 9a4d284d / bba44981 | f0433aa0 / c89fe7a0 | 입력 첫 원본 → 고정된 v1·KR·/a · included+duplicate → included+duplicate |
| 완전 동일 | 12302197 / 9e96d7d6 | feaf90f3 / 357f19e7 | 단일 합산 유지 · included+duplicate → included+duplicate |
| 무료 10·20 | af347965 / 3f315afa | fc5838fd / 7c9987c9 | 잘못된 완전 합계 → 상태 partial · included+duplicate → conflict+conflict |
| 무료 10·10.0 | 5b234500 / 9d1a4d96 | 83daea9e / 43fedd53 | 단일 합산 유지 · included+duplicate → included+duplicate |

비교마다 실제 자산 ID는 새로 발급했다. 역순 비교의 대표 동등성은 도구명에 붙는 무작위 태그를 제외한 원본 결제 input 전체로 확인했다. 금액의 소수 자릿수와 수량 원문은 응답에서 잃지 않는다. 과금 충돌이 있으면 확인한 정상 계약 55원만 부분합으로 남는다.

결제 행에서 included로 선택한 원본과 충돌 상태를 다시 뽑았다. 왼쪽 두 항목은 기준 버전 정순과 역순이다. 오른쪽 두 항목은 수정 버전 정순과 역순이다.

~~~text
판본 : v1/KR/a, v2/KR/a → v1/KR/a, v1/KR/a
지역 : v1/KR/a, v1/US/a → v1/KR/a, v1/KR/a
URL : v1/KR/a, v1/KR/z → v1/KR/a, v1/KR/a
복합 : v1/KR/a, v2/US/z → v1/KR/a, v1/KR/a
동일 : v1/KR/a, v1/KR/a → v1/KR/a, v1/KR/a
수량 충돌 : 10 included, 20 included → 10/20 conflict, 10/20 conflict
수량 동등 : 10 included, 10.0 included → 10 included, 10 included
~~~

### E2. 직접 관계 실서버와 결정 기록

linked의 문서 편집기 A는 첫 환경의 단독 자산이다. 다른 환경에서 A → 사용함 → 교정기 B → 사용함 → 인쇄기 C를 구성한다. 기준 환경과 A를 바꾸지 않고 PATCH /assets/{id} 200 또는 DELETE 204 후 동일 계획을 다시 읽었다. 변경 직후 이전 비교 본문은 깊은 동등성 검사를 통과했다.

| 직접 변경 | 수정 전 비교 | 수정 후 최초 → 새 비교 | DB에서 확인한 B 원본 → 갱신 |
|---|---|---|---|
| 모델 | fab0f850 valid | 752a1041 → 7e2d89fc | 기준 → 교정 2 |
| 버전 | 6c4e166b valid | 096baad6 → 6ed6e8ca | 1.0 → 3.0 |
| 보관 | 617da59c valid | 198f893c → 039e48a5 | owned → archived |

저장본 1을 사용한 유지 요청은 모두 409 INVALID_STATE. 명시적 기준 갱신 PATCH 200 후 revision 2로 분석 POST 201, 최신 계획 revision 3으로 복원했다. 새 기준의 model·version·status 세 값은 각각 자산 조회와 동일했다. 과거 행은 이전 입력을 유지했다. 간접 C(4306ed0f), B의 결제만 변경(1169e852)은 comparable/valid로 남았다. 두 경우에도 만료를 막기 위해 전체 공유 환경과 간접 관계를 기준으로 삼지 않았다.

### E3. MySQL CLI와 원본 대조

~~~sql
SELECT id, SHA2(inputs,256), SHA2(result,256) FROM plan_comparison ORDER BY id;
SELECT inputs, result FROM plan_comparison ORDER BY recorded_at;
SELECT LEFT(id,8), JSON_EXTRACT(result,'$.baseline.cost.status'),
       JSON_EXTRACT(result,'$.baseline.cost.rows[*].input.quantity'),
       JSON_EXTRACT(result,'$.baseline.cost.rows[*].category')
FROM plan_comparison
WHERE JSON_EXTRACT(result,'$.baseline.cost.rows[0].input.amount')='0'
AND JSON_EXTRACT(result,'$.baseline.cost.rows[0].input.quantity') IS NOT NULL;
~~~

수정 직전 89건의 id와 두 해시를 수정 뒤 목록과 비교했다. 기존 쌍 누락 및 변경은 0건이다. CLI의 두 JSON을 행별로 파싱해 inputs와 result.snapshot을 139건 모두 대조했다. 새 19개 계획의 최신 DB 결과와 실제 HTTP GET 전체가 일치했다. 결제 14개 계획에서 원본 자산 GET의 charges와 저장 input.tools의 charges를 대조했다. 공유 자산은 기존 두 입력과 각 갱신 기준의 이웃 필드를 직접 조회했다.

~~~text
af347965 complete 10    20   included duplicate
3f315afa complete 20    10   included duplicate
fc5838fd partial  10    20   conflict conflict
7c9987c9 partial  10    20   conflict conflict
83daea9e complete 10    10.0 included duplicate
43fedd53 complete 10    10.0 included duplicate
model   rev 3 decisions 0 [1 기준 1.0 owned] [3 교정 2 1.0 owned]
version rev 3 decisions 0 [1 기준 1.0 owned] [3 기준 3.0 owned]
archive rev 3 decisions 0 [1 기준 1.0 owned] [3 기준 1.0 archived]
~~~

순번만으로 자료를 연결하지 않았다. 기존 ID로 해시를 확인했고 최신 비교 ID로 응답을 연결했다. 갱신 전후는 같은 기준 자산 ID를 사용했다. 전체 CLI 결과의 첫 대조에서 snapshot.base에 없는 environmentId로 묶어 0건을 얻었다. 원본 필드 구조를 확인하고 같은 가상 기준 자산별로 두 행씩 대조했다.

### E4. 직접 회귀와 결함별 시험

- 수정 서버에서 [09.7.7 전용 API](../../tests/e2e/comparison-integrity.cjs) after 실행. 혼합 616f6acc, 금액 누락 d02960bf, 수량 누락 fb34959f, 재입력 역순·정보 미확인·충돌·정상 가산 검증. 공유 환경 직접 변경 만료·무관 변경 유효, 이전 유지 거부, 갱신·재시도·결정 연결 e3ab09ea 확인.
- [기존 비교 시험](../../tests/e2e/comparison-audit.cjs) shared에서 공유 회차별 중복과 다른 계약 포함, 동일 원본 확인. gate의 C02 94bdd039 금액 100/101 conflict 양쪽과 A06 판정 통과. 최초 PowerShell 출력 처리 중 shared 연결이 끊겨 AsyncRequestNotUsableException이 기록됐다. 결과 목록이 만들어지지 않아 새 가상 요청으로 해당 묶음을 완료했다.
- 실제 Gradle AnalysisTest 기존 6개와 SharedAssetTest의 savedAnalysisUsesCurrentSharedRevisionsAndOnlyDirectReferences, comparisonReceiptsRollbackAndCompete 통과. [새 Java 시험](../../backend/src/test/java/com/withly/AnalysisTest.java)에서 회차별 기준 청구일·출처 선택과 0 대 0.0000000000000001 수량을 추가 확인했다. 8+2개 통과. 최초 반복 회차 시험은 여러 날짜 전체의 표시 순서까지 비교해 실패했다. 개별 날짜의 대표·상세 행 전체와 양쪽 30원을 별도로 단언했다. 서로 다른 결제일의 표시 순서는 기존 최초 등장 순서다.

### E5. 실제 Chrome 및 검수 빌드

- 검수 가상 자료 35건이 든 기존 전용 스키마를 복제해 18974에 수정 JAR을 연결했다. 기존 DB·URL·이력 보존. 예전 유지 결정은 kept/historical, 이전 진행 중 규칙 P05-P08/09.7.1 조회는 200 stale/expired였다. 검수 화면은 변경이 없어 승인된 dist977을 그대로 제공한다. 백엔드 규칙 P05-P08/09.7.8을 직접 확인했다.
- Chrome에서 API와 양안 입력 행 14경로(판본·지역·URL·복합·동일·무료 충돌·표기 차이의 정역순), 유효 대조군 2경로, 기준 갱신 후 3경로, 만료 중 3경로를 대조했다. 유지안 버튼·기준 갱신 검토·상세 펼치기·접기, 원본 근거와 수량, 브라우저 오류와 가로 초과를 검사했다. 별도 환경에서 응답 주입 없이 실행했다.
- 최초 화면 시험은 API가 이미 갱신한 계획을 만료 전용 자료로 사용해 실패했다. renewed에 revision 3을 확인하고 pending에서 유지 409 후 멈춘 별도 모델·버전·보관 사례를 확인했다. 외부 검사에서 두 안의 경고와 요약까지 읽어 4회 및 3회가 집계된 실패는 실제 결제 키로 유지안 두 행을 지정해 재확인했다.
- 기존 터널의 읽기 전용 프록시를 교체했다. HTML 빌드 바이트, GET 200, 규칙 버전, 원본 수량·근거, 미갱신 보관 건의 기준 검토를 외부 HTTPS에서 확인했다. POST 분석·PATCH 계획·DELETE 계획은 405였고 전후 GET이 동일했다.
- [검수 홈](https://bikes-tract-thru-roland.trycloudflare.com/) · [수량 충돌](https://bikes-tract-thru-roland.trycloudflare.com/environments/2e6b14af-b134-4779-874a-c1dc12fe36d6/plans/c2b49ca8-c90b-4bfd-a3ca-ad83fc0b9be9) · [역순 판본·지역·URL](https://bikes-tract-thru-roland.trycloudflare.com/environments/20edaec7-a545-43a9-8b71-9057659bcbac/plans/6779b721-e1e6-4032-b4fc-b36ac1a168ab) · [보관으로 만료](https://bikes-tract-thru-roland.trycloudflare.com/environments/ca6776b8-bc35-4ceb-92c7-d2a3a1e98159/plans/37264458-f338-4c73-a955-e37b136b41ca). 임시 터널이 실행 중일 때만 열람 가능하다.

종료 검토 시 기존 수행 건수와 신규 경계 단언을 더해 통과율을 만들지 않았다. I03은 공유 금액·중복, C04는 정보 보존·미확인 순서, C05는 숫자 동등성과 회차별 원본, C02는 무료 입력 충돌까지 다시 판정했다. S05~S05c·I04는 이웃의 실질 조건과 표시 정보의 경계를 모두 포함한다. 기존 U02의 나머지 폭 근거는 양식과 레이아웃에 변경이 없어 재사용한다.

## C. 결함 기록

| ID | 수정 전 재현·원인 | 확정한 수정 범위 | 수정 후 | 회귀 | 상태 |
|---|---|---|---|---|---|
| D04 | 같은 자산·청구·회차에서 source 일부만 정렬해 동률이면 먼저 받은 입력이 포함됨 | Costs에서 자산과 입력의 나머지 필드까지 동률 해소. 신뢰 우선순위 추가 없음 | 서로 다른 근거 단독 세 축과 복합 역순 대표 일치 | E1·E3~5 | 충족 |
| D05 | 0×10과 0×20의 계산액과 단가·단위가 같아 중복으로 확정 | Cost의 원 수량 수치 비교. 누락·혼합 통화가 먼저 판정됨 | 두 원본 conflict, 10.0과 10은 합산 1회 | E1·E3~5 | 충족 |
| 직접 이웃 | 모델·버전·보관을 저장하지 않아 최신값과 비교 불가 | CurrentConfiguration.Neighbor에 해당 세 필드만 추가하고 Snapshot.matches 재사용 | 직접 변경 3개 만료 및 회복, 대조군 2개 유효 | E2·E3·E5 | 충족 |

## D. 남은 검증

| ID | 사유 | 시도·증거 | 조건 | 이후 |
|---|---|---|---|---|
| 원격 CI | 미검증 | 로컬 전용 시험·공개 읽기 검수 | 푸시 별도 승인 후 해당 SHA 실행 확인 | 승인 대기 |
| N01·N02 | 해당 없음 | 이번 검수는 비교 경계까지 | 실제 적용·이력, SEC-01~09, 전체 안정화 제외 | 이후 별도 승인 |

동일 입력과 무관한 35건의 일괄 재시험, 전체 프로젝트 안정화 및 새 디자인 검수는 수행하지 않았다. 과거 비교는 원래 ruleVersion과 저장 결과를 유지한다. 이전 규칙으로 진행 중인 비교는 새 규칙에서 만료된다. 기준과 조건을 확인하고 재비교하기 전에는 과거 결과로 유지 결정을 할 수 없다. 기존 환경에 실제 변경을 적용하지 않는다.

## E. 종료 판단

영향을 받은 기존 ID의 판정은 모두 충족이다. 이전 매트릭스 중 영향이 없는 작업 근거·소유 범위·상태 이력 등은 [09.7.7](Phase-09.7.7.md) 및 연결된 시험 근거를 유지한다. D04·D05·직접 이웃 필수 경계에 부분 충족·미충족·미검증이 없어 Phase 09.7은 종료 가능하다. Phase 09.8 진입은 사용자 승인 대기다.

변경 대상은 Costs, CurrentConfiguration, ComparisonEngine 규칙, AnalysisTest, OpenAPI, 비교 도우미와 경계 API·Chrome 시험, API 규약·데이터 사전·검수 보고서·ROADMAP·CHANGELOG다. 원래 화면, 엔드포인트, 데이터 테이블과 금액 집계 정책을 유지한다. 입력 누락에 보수적으로 대응하면서 무료 서비스를 쓰는 사용자도 업무 분량 차이를 확인할 수 있다.
