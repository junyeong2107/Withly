# Phase 09.7.7 · 비교 기능 재검수

> [09.7.8 경계 재검수](Phase-09.7.8.md)에서 대표 결제·무료 수량·직접 연결 자산의 세부 만료 조건을 보완했다. 아래는 당시 규칙의 기록이다.

## A. 검수 기준과 재현

- 기준 9d2fd2441a313e29c2bd1335b350455d54d3ec7f(main) · [09.7.6 원본 표](Phase-09.7.6.md) · [결함 절차](../development/Acceptance-Criteria.md). 승인 정책 F04~07, P03·P05~10 중 직접 공유, 비용, 비교 근거와 결정 일관성만 변경 영향으로 선정했다. 관찰된 결함과 관련된 기존 판정은 이 보고서로 갱신한다.
- 공유 작업의 조건이 달라지면 사용자가 이전 결론을 그대로 확정할 위험이 있다. 편집 도구를 바꿀 때는 직접 사용하는 교정기와 그다음 단계의 인쇄기를 구분해야 한다. 결제 근거 하나가 빠지면 사용자가 보류 이유를 대조할 수 없다. 그래서 판단 입력과 화면 문구, 합산 가능 여부와 결과 행 수를 각각 분리했다.
- Windows, Java 21.0.9, Spring Boot 4.0.10, 별도 MySQL 8.4.10 127.0.0.1:33977, V8. 가상 자료만 사용한 withly_dev 및 트랜잭션용 withly_test. 수정 전 18977, 수정 후 18984. Chrome 159.0.8154.113, 터치 390×844. 분석 기간 2027-01-01 이상 07-01 미만. 실제 API를 브라우저와 Node에서 호출했다. 서버 응답 대체 없음.
- 재현용 [API 시험](../../tests/e2e/comparison-integrity.cjs) · [직접 관계](../../tests/e2e/comparison-audit.cjs) · [상세 Chrome](../../tests/e2e/comparison-integrity-ui.cjs) · [공유 Chrome](../../tests/e2e/comparison-audit-ui.cjs) · [409 경로](../../tests/e2e/comparison-shared.cjs). 명세와 시험을 먼저 대조하고 수정 전 previous()로 세 증상을 관찰했다. 검수 전용 임의 ID를 발급하므로 아래 ID 앞 8자는 이번 실행에 한한다.

독립 재현은 빈 가상 DB에서 시작한다. 기존의 격리 계정을 환경 변수로 제공하고 같은 DB에 기준 JAR, 수정 JAR 순으로 기동한다. Flyway 외 스키마 변경은 없다. before는 기준 버전에서만 실행한다. before가 만든 다섯 건의 ID 목록을 legacy가 읽는다. Chrome refresh는 이 목록의 shared 가상 계획 하나만 직접 갱신한다. 경로 파일은 매번 비어 있는 새 이름을 쓴다. Chrome 쓰기 검증은 수정 빌드를 제공하는 로컬 프록시 15984만 사용한다.

~~~powershell
$env:WITHLY_SYNTHETIC='yes'
node tests/e2e/comparison-integrity.cjs 18977 before .tmp/pre977.json
node tests/e2e/comparison-integrity.cjs 18984 legacy .tmp/pre977.json
node tests/e2e/comparison-integrity-ui.cjs 15984 .tmp/pre977.json refresh
node tests/e2e/comparison-integrity.cjs 18984 after .tmp/bounds977.json
node tests/e2e/comparison-integrity-ui.cjs 15984 .tmp/bounds977.json
node tests/e2e/comparison-audit.cjs 18984 shared .tmp/impact977.json
node tests/e2e/comparison-audit-ui.cjs 15984 .tmp/impact977.json shared
node tests/e2e/comparison-shared.cjs 18984 15984
foreach ($id in 'gate','edges','snapshots','extra') { node tests/e2e/comparison-audit.cjs 18984 $id }
node --test frontend/tests/comparison-pairs.test.js
# backend 디렉터리, withly_test 전용
.\gradlew.bat bootJar test --tests '*AnalysisTest' --tests '*SharedAssetTest.comparisonReceiptsRollbackAndCompete' --tests '*SharedAssetTest.savedAnalysisUsesCurrentSharedRevisionsAndOnlyDirectReferences'
~~~

### E1 · 실제 HTTP와 기저 자료

- 원고 환경은 A만 사용한다. 다른 환경에 A→B→C와 A의 ‘교정 요청’ 조건 PDF, B 전용 ‘별도 발송’을 둔다. 비교 생성 POST /api/v1/plans/{id}/analysis 201 후 공유 환경만 PATCH 200, GET 계획 200. 기준 버전에서 PDF→SVG에도 valid/comparable, A→B를 뒤집어도 valid. B가 directImpacts에 없다. 9a341728은 변경 전 공유 비교다.
- POST 이후 수정 전 DB 청구 3입력(동일 키 두 개 + 별도 55원)에 결과 2행. 3b406313은 KRW 100 한 행, 58e69c77은 순서를 바꾸자 USD 8 한 행. d5922624는 금액 누락 원본 행 자체가 사라졌다. 비교 본문·이후 GET·DB 행 수를 대조했다.
- 새 계획 f4b5b39a에서 조건·관계·역할 등 공유 환경 PATCH 12회. 비교 ID 0023107e, 계획 1·기준 1·differences=[] 유지. 유효 4회, 만료 8회. 각 만료에서 POST decisions(keep)와 POST analysis가 모두 HTTP 409 INVALID_STATE, 다시 읽은 본문 동일. 기준 갱신 PATCH 200 → 분석 201, 같은 키 재요청 201 본문 동일 → 유지 200. 최신 비교 7ee91cae, kept 4. 이전 기록을 덮어쓰지 않았다.

### E2 · MySQL CLI와 실제 저장 전후

~~~sql
SELECT p.revision, c.plan_revision, LEFT(c.id,8), JSON_LENGTH(p.body,'$.decisions'),
       LEFT(JSON_UNQUOTE(JSON_EXTRACT(p.body,'$.decisions[0].comparisonId')),8),
       JSON_EXTRACT(c.inputs,'$.directSharing.*[0].tasks[0].conditions')
FROM plan_comparison c JOIN change_plan p ON p.id=c.plan_id
WHERE LEFT(p.id,8)='f4b5b39a' ORDER BY c.plan_revision;
SELECT id,SHA2(inputs,256),SHA2(result,256) FROM plan_comparison ORDER BY id;
SELECT inputs,result FROM plan_comparison ORDER BY recorded_at;
~~~

~~~text
계획  비교rev  비교ID    결정수  결정 대상  조건
4     1       0023107e  1      7ee91cae  [["PDF"]]
4     3       7ee91cae  1      7ee91cae  [["SVG"]]
DB snapshots 64
DB snapshot + REST + asset match 13
~~~

CLI에서 추출한 inputs와 result.snapshot을 JSON으로 파싱해 깊은 동등성을 확인했다. 새 시험 13개 계획의 최신 GET과 DB result 전체, 결정의 comparisonId, 보유 자산 GET의 원래 charges와 inputs.input.tools의 charges를 대조했다. 기준 빌드의 5개 ID와 두 SHA-256은 모두 유지됐다. 검수용 DB 원문·접속 파일은 제출물에서 제외했다.

### E3 · 비용의 양안 응답

모든 행에 동일 청구 2입력, 별도 정상 55원. 아래는 기준안에 대한 실제 응답 요약이다. 변경안에도 두 원본, 통화·결제일·단가·단위·수량·출처 일치와 같은 합계를 단언했다. 미확인·충돌·혼합 시 deltaKRW=null이다.

| 비교 ID | 입력 | 행 판정 | 상태·확인한 원화 |
|---|---|---|---|
| f3eb24fe | 10×10과 20×5 | conflict 두 건 | partial 55 |
| 0103f828 | 10.00×10과 10×10.0 | included·duplicate | complete 155 |
| 91b2a171 | 확인일 없음 | unknown 두 건 | partial 55 |
| a61ae5d9 | KRW 100, USD 8 | suspended 두 건 | suspended 55 |
| 2fef86d4 | USD 8, KRW 100 | suspended 두 건 | suspended 55 |
| b9f8b5e2 / 286721b8 | 100과 null 양방향 | unknown 두 건, 미확인액 null | partial 55 |
| 3c855bd3 / 13e5f74c | 수량 또는 근거 누락 | unknown 두 건 | partial 55 |
| d42e55f7 | 100과 200 | conflict 두 건 | partial 55 |
| c8826a03 | 100과 100.0 | included·duplicate | complete 155 |
| 4b74f894 | 서로 다른 결제일 | included 두 건 | complete 255 |

### E4 · 직접 영향, 동시성, 화면

- shared 실제 API update/replace/remove, 각 비교 201. 원래 환경 두 곳과 원본 자산·결제 내역 GET 동일, 결정 0. 가상 환경의 연결만 변경하는 경우에는 다른 환경의 연결과 공유 월 계약을 유지한다. 직접 연결을 표시해도 B 전용 작업을 A의 작업으로 판정하지 않는다.
- Gradle 8개 통과. AnalysisTest 6개와 [SharedAssetTest](../../backend/src/test/java/com/withly/SharedAssetTest.java)의 직접 참조 및 comparisonReceiptsRollbackAndCompete. MySQL 영수증 기록 강제 실패 시 HTTP 500, 비교·영수증 각 0, revision 0. 동일 키 재시도 201 재현, 다른 입력 409, 경합 201/409. 이 시험은 검증 전용 롤백 경로다. D01~03은 정상 서버 요청으로 재현했다.
- Chrome에서 공유 충돌 후 유지안 차단, 실제 기준 갱신과 재비교 후 revision 3·639db17c 및 선택 복구를 확인했다. comparison-shared의 실제 409와 복구 시험 중 503은 모의 응답이다. Chrome에서 공유 변경 세 종류, 수정된 변경 영향과 12개 비용 사례의 양쪽 상세 열기·접기 및 항목 대조를 확인했다. 기존 세부 접기 안쪽을 열기 전에 읽던 시험이 실패해 실제 두 안의 세부 토글까지 누르도록 수정했다. 비교 쌍 Node 5개 통과.
- [검수 홈](https://bikes-tract-thru-roland.trycloudflare.com/) · [직접 영향](https://bikes-tract-thru-roland.trycloudflare.com/environments/f2a126f3-f07c-474c-a61f-c179eca70fea/plans/968b50c8-d9b4-4619-bb4d-35f2191cbbf1) · [통화 혼합](https://bikes-tract-thru-roland.trycloudflare.com/environments/4a4fa346-29fb-4d81-8241-287b9f3cf863/plans/c65e7900-0c79-46ea-a04a-d69169c77a10). 기존 가상 검수 자료의 복제본 + 신규 가상 예시, 루프백 게이트만 전환. 외부 Chrome에서 HTML 빌드 일치, GET 200, 직접 도구와 KRW 100·USD 8·확인분 55 표시, POST/PATCH/DELETE 405 및 재조회 동일. 기존 주소의 과거 비교도 GET 200, stale/expired였다.

### E5 · 청구 단위 원본 응답 발췌

[양안 계약 단언](../../tests/e2e/comparison-integrity.cjs)의 brief 순서는 source.rights, currency, amount, category다. 동일 비교의 GET 전체 일치를 먼저 검사했다. 목록에서 충돌액과 누락 수량은 원본 input과 함께 읽는다.

~~~text
unitConflict f3eb24fe-b821-4b39-9ecf-7ce4e0aac165 partial 55 [["단가 가","KRW","100","conflict"],["단가 나","KRW","100","conflict"]]
equivalent 0103f828-5b03-4e77-b968-5d92b821c7d8 complete 155 [["표기 가","KRW","100.00","included"],["표기 나","KRW","100.0","duplicate"]]
undated 91b2a171-9f95-4ef5-9ff3-d544e7200ec7 partial 55 [["근거 가","KRW","100","unknown"],["근거 날짜 누락","KRW","100","unknown"]]
mixed a61ae5d9-0b03-4c85-817e-662cedeff1f9 suspended 55 [["근거 가","KRW","100","suspended"],["근거 나","USD","8","suspended"]]
unknown b9f8b5e2-9e03-4b8a-866c-03592c498c3e partial 55 [["근거 가","KRW","100","unknown"],["근거 다","KRW",null,"unknown"]]
reverse 2fef86d4-ad9e-4005-9b02-cf7f8f28589e suspended 55 [["근거 가","KRW","100","suspended"],["근거 나","USD","8","suspended"]]
reverseMissing 286721b8-d603-4009-8859-f1cc028ae3d4 partial 55 [["근거 가","KRW","100","unknown"],["근거 다","KRW",null,"unknown"]]
usage 3c855bd3-13c2-4669-a5a0-a6a2c47b19cd partial 55 [["근거 가","KRW","100","unknown"],["수량 미입력","KRW",null,"unknown"]]
proof 13e5f74c-233d-4f65-83c1-c8abd4ef362d partial 55 [["근거 가","KRW","100","unknown"],["미확인","KRW","100","unknown"]]
conflict d42e55f7-f4b2-40c1-a562-9d4943e00429 partial 55 [["근거 가","KRW","100","conflict"],["근거 라","KRW","200","conflict"]]
duplicate c8826a03-49be-46f1-8ec7-0ad661ed05ae complete 155 [["근거 가","KRW","100","included"],["근거 마","KRW","100.0","duplicate"]]
separate d858b389-c03c-4f9f-b747-2a6ab360928e complete 255 [["근거 가","KRW","100","included"],["근거 바","KRW","100","included"]]
~~~

## B. 요구사항별 매트릭스

[09.7.6의 기준·코드·원본 실행표](Phase-09.7.6.md)를 같은 ID로 연결한다. 아래에서 ‘재사용’은 9d2fd24에서 해당 코드·조건이 그대로인 범위만 가리킨다. I04의 과거 기대는 폐기했다. 같은 행에 묶은 ID는 각각 같은 판정이다.

| 검수 ID | 요구사항·코드 경로 | 발생 조건 | 기대 | 실제 | 증거 | 판정 |
|---|---|---|---|---|---|---|
| S05 | P03 CurrentConfiguration.directUses / PlanService.view | 같은 이름 조건 PDF→SVG, 역할·직접 작업 해제 | 만료·결정 거절 | expired, 409 두 경로, 기존 결과 동일 | E1·E2 | 충족 |
| S05a | P03 Snapshot.matches | 직접 관계 추가·삭제·역전·종류 변경, 작업 참여자 변경 | 모두 만료 | 8개 만료 조건 각각 충돌 후 불변 | E1 check | 충족 |
| S05b | P03·08 공유 기준 | B 전용 작업, B→C 역전·삭제, 역할 원상 복원 | 불필요한 만료 방지 | valid 4회 | E1 | 충족 |
| S05c | P03 저장·복원 | 기준 갱신 및 이전 기록 | 새 입력만 재분석, 과거 유지 | PDF/SVG 분리, 구 규칙 5건 만료와 유지 거절 | E1·E2·legacy | 충족 |
| I01 | P08 EnvironmentAnalysis.describe | 공유 업데이트 | 직접 작업·방향·역할 명시 | 교정 요청 SVG와 A→사용함→B | E1·E4 | 충족 |
| I02 | P08 ComparisonEngine.project | 제거·교체 | 다른 환경 연결 유지 | remove 1cc23d4d, replace f2e62087, 기존 계약 유지 | shared·E4 | 충족 |
| I03 | P07 Costs | 같은 계약·다른 계약 | 회차별 한 번 및 분리 | 6회×양안, 공유 포함+중복, 별도 포함, 240000원 | shared·E4 | 충족 |
| I04 | P08 directUses | A→B→C | B 포함, C·B 전용 작업 제외 | 교정기와 방향 표시, 별도 발송·인쇄기 제외 | linked·Chrome E4 | 충족 |
| I05 | P03·08 비교 저장 | 세 변경 전후 | 원본 불변 | 환경·자산·결제 동일, 결정 0 | shared·E2 | 충족 |
| A06 | P07 ComparisonEngine.run | 단가 누락·통화 혼합 | 비용과 적용 조건 독립 | e90dae31 partial, e696ce31 suspended, 각각 true·차이 null | gate·E3 | 충족 |
| C02 | P07 Costs.calculate | 액수 또는 단가 충돌 | 전부 확인 대기 | 100/101 및 같은 총액 상이 단가 conflict 각 두 행 | gate a2fa3ed9·E3 | 충족 |
| C03 | P07 회차·부분합 | 수량·금액·근거 누락, fixture | 원본과 확인분 보존 | 55원 확인, 별도 edges 200원·부분 −200 | E3·4d823885 | 충족 |
| C04 | P07 통화·순서 | 혼합·결측 역순 | 같은 판정과 원본 유지 | 양방향 2행, 동일 부분합 | E3 | 충족 |
| C05 | P07 결제 키·예정일 | 소수 표기·다른 날 | 중복만 제외 | 155/255 | E3 | 충족 |
| S01·S02·S06 | P03 저장·결정 | 연속 저장·보류·재개·과거 ID | 최신 ID와 결정 연결 | c4c095fc, 1/2/6 비교, 유지 7 historical, 이전 ID 409 | snapshots | 충족 |
| S03 | P03 동시성 | 실패·재전송 | 원자성·한 번 저장 | 500 후 0건, 경합 정상 | E4 | 충족 |
| S07 | P03 기준 버전 | 실제 자산 갱신 | 기존 기록 유지·취소 가능 | 942c27de STALE_BASE, expired, cancelled 2 | edges | 충족 |
| U01·U02 | F04~07 비교 화면 | 직접 영향·비용·만료 | 서버와 일치, 결정 차단·복원 | Chrome 상세·복구, 기존 폭 근거는 구조 동일 부분만 재사용 | E4·09.7.5 | 충족 |
| A01~05·A07~12 | P05~08 판정 | 근거·후보·경계 | 기존 승인 판정 유지 | 호환 충족 true, 비호환 false, 조건부·미확인 false, 후보 근거 승계 없음 | gate e0c29041·dd68dd32, extra abef0f24, edges b4881455 | 충족 |
| C01·S04·X01 | P07·09·10 | 달력·소유권·후보 유형 | 경계와 범위 보존 | 달력 시험 통과. 이전 타 공간 404와 후보 출처 기준 유지 | E4 및 09.7.6 동일 ID의 원 시험, 소유 조건·후보 원본 처리 불변 | 충족 |

## C. 개별 결함 처리

| ID | 재현과 원인 | 수정 범위 | 수정 전후 | 회귀 | 상태 |
|---|---|---|---|---|---|
| D01 | 작업명만 표시용 문자열로 저장해 조건·방향을 잃음 | 실제 공유 환경·역할·작업·직접 끝점만 보관, 표시 문구를 비교 키에서 제외 | 같은 제목 조건 변경 valid → expired. 무관한 변경 valid | S05~c | 수정 확인 |
| D02 | 기존 공유 작업 조회에 직접 관계가 없고 시험도 B를 제외 | 양 끝 ID로 직접 관계를 선별하고 종류·방향·역할 표시, API와 화면 단언 수정 | B 없음 → B 포함, C 및 B 전용 작업 제외 | I01~05·U01 | 수정 확인 |
| D03 | 보류·미확인 분기에서 회차 첫 행만 반환 | 그룹 전체로 분류 후 각 입력과 출처 보존. 사용량 원가·수량 표시 | 혼합·미확인 1행 → 2행. 확인한 회차만 합산 | A06·C02~05·E3 | 수정 확인 |

기준 보고서의 ‘직접 이웃 제외’와 ‘필수 30건 충족’은 당시 판정이다. 직접 영향은 실행 전 점검할 범위이며 연결 삭제나 다른 환경의 실제 변경을 뜻하지 않는다. 같은 결제 키라도 회차가 다르면 별개다. 미확인인 결제를 0원으로 표시하지 않는다.

## D. 잔여 검증

| ID | 사유 | 확인한 범위 | 잔여 조건 | 단계 |
|---|---|---|---|---|
| N01·N02 | 해당 없음 | 기존 두 제외 항목 유지 | 적용·이력, SEC-01~09, 전체 안정화는 별도 승인 | 후속 |
| CI | 원격 미검증 | 로컬 전용 시험 및 외부 읽기 전용 접속 | 승인 후 해당 SHA의 Actions 확인 | 푸시 승인 후 |

시행 중 MySQL JSON 문자열 간 직접 등식에서 1267 정렬 규칙 충돌이 발생했다. CLI 추출 후 JSON 값 비교로 검증했다. npm.ps1 실행 제한은 npm.cmd로 빌드했다. 작업 중단 시점 이후 단가 경계와 기준 불변 단언을 확인했다. 전체 Chrome·전체 CI를 재실행하지 않았다. 구 기록에서 애초에 저장하지 않은 상세를 소급 생성하지 않는다.

## E. 종료 판단

기존 필수 ID 30개와 추가 S05a~c·C04~05 총 35개 충족, 필수 부분 충족·미충족·미검증 0, 기존 제외 2개 유지. D01~03 실제 재현 및 수정 후 검증 완료. 검수 범위에서 09.7 종료 준비 완료, 09.8 진입은 사용자 승인 대기다.

변경 경로는 analysis(Assessment·Costs), environment(CurrentConfiguration·EnvironmentService·EnvironmentAnalysis), changeplan(Comparison·ComparisonEngine·PlanService), Analysis.jsx, OpenAPI, 비교 시험 4개, API 규약과 데이터 사전, 검수 기록·ROADMAP·CHANGELOG다. 새 API·의존성·마이그레이션이 없고 기존 저장 이력은 그대로다. MySQL 검증은 로컬에서 수행했고 원격 실행 결과는 별개다.
