# Phase 09.7.9 · 공유 기준 변경 설명과 재비교 검수

## A. 기준과 검수 범위

기준 main 818856ae122e42dae857343e9ac4f033bdf42472 · [P03·P08](../planning/Phase05-Features-and-Policies.md) · [결함별 6단계](../development/Acceptance-Criteria.md) · [이전 09.7.8](Phase-09.7.8.md). 이번 검수는 D06과 기준 조회·판정·갱신이 만나는 경로에 한정한다. 새 분석 규칙을 만들지 않았다.

사용자는 같은 편집기를 원고 작성과 검토에 함께 쓴다. 담당 환경의 역할만 달라졌는지, 교정 도구가 보관됐는지에 따라 재검토할 내용이 다르다. 원래 화면은 만료 이유만 알려 줘 다른 환경을 일일이 열어도 과거 값을 알 수 없었다. 그래서 이전 비교와 현재 상태를 한 화면에서 대조하고 갱신 직전에도 같은 자료를 읽을 수 있게 했다. 직접 작업과 관계의 변경을 설명하며 계약 해지·실제 적용·자동 적합 판정을 수행하지 않는다.

### A1. 수정 전 재현과 검수 기준

1. 기준 JAR에서 공유 A와 이웃 B가 같은 환경의 A→B 관계를 사용하도록 구성했다. A만 있는 다른 환경에서 계획을 저장하고 분석 201 후 B의 모델과 버전만 PATCH 200. 계획 27fffe0b의 비교 16da0b2b에 GET 200 stale/expired, differences=[], sharedChanges 필드 없음. 직접 변경은 감지됐지만 작업·자료·결제·공유 범위를 묶은 사유만 있었다. Chrome 양쪽 폭에서 기준 갱신 검토를 눌렀으나 교정 2와 3.0은 나타나지 않았다.
2. MySQL CLI의 plan_comparison.inputs는 B=3030ced0의 기준/1.0이고, asset은 교정 2/3.0이었다. 같은 데이터와 비교 ID를 수정 서버에서 다시 읽기로 했다. PlanService.view는 Snapshot.matches의 불리언을 만료 판단에만 쓰고 differences는 자체 환경과 보유 후보 중심으로 계산했다. Plans.jsx도 이 목록만 표시했다. 재조회 실패 시 키 변경으로 기존 화면을 잃을 수 있었다.
3. 수정 전 기대를 다음과 같이 고정했다. 공유 관계를 자산 ID·환경 ID·직접 상대 ID로 대조한다. 화면 문구나 이름으로 연결하지 않는다. 조건과 참여자·관계 양 끝 및 종류는 실제 저장한 원본 단위로 확인한다. 간접 이웃·무관한 결제는 제외한다. 없는 과거 정보는 미기록이다. 승인 전·오류 때 유지 결정 차단, 갱신·재비교 시 새 입력과 이전 결과 보존을 각각 검증한다.
4. 수정 후 같은 16da0b2b를 GET해 두 변경 행의 자산 전체 ID와 저장값, 현재값, 최신 비교 ID를 대조했다. Chrome에서 저장 당시와 현재 두 열, 갱신 검토 단계의 순서와 유지 결정 제한을 확인했다. 동시 변경·이름 충돌·구 규칙·실패·복구와 직접 영향 경계는 아래에 분리했다.

### A2. 환경과 재현 명령

Windows · Java 21.0.9 · Spring Boot 4.0.10 · MySQL 8.4.10 전용 시험 인스턴스 V8 · Chrome 159.0.8154.113. 33977 격리 withly_dev 및 withly_test, 수정 전 18985와 UI 15986, 수정 후 18986과 15987. 390×844 터치 및 1440×900. 가상 업무 자료만 사용했다. 이전 규칙은 격리 DB에 실제 기록으로 남은 09.7.7 및 09.7.1 분석을 사용했다. 이름과 ID에는 매 실행 고유 태그가 붙는다. 기존 행은 초기화하지 않는다.

루트에서 기존 격리 DB 설정으로 두 JAR을 시작한다. 각 프런트 빌드와 API가 같은 서버를 바라보는지 먼저 확인한다. 이전 판본 계획은 소유한 가상 계획의 실제 경로를 환경 변수로 지정한다. 사전 자료가 없다면 두 구 규칙 시험은 미검증으로 구분한다. 프런트 동작 시험은 공개 프록시와 분리한다. 각 출력은 새로운 파일명으로 만든다. 배치 실행 시 앞선 명령 실패 시 중단한다.

~~~powershell
$env:WITHLY_SYNTHETIC='yes'
node tests/e2e/comparison-drift.cjs 18985 before .tmp/pre979.json
node tests/e2e/comparison-drift-ui.cjs 15986 before .tmp/pre979.json
node tests/e2e/comparison-drift.cjs 18986 after .tmp/set979.json .tmp/pre979.json
node tests/e2e/comparison-drift.cjs 18986 profiles .tmp/set979.json $old977 $old971
node tests/e2e/comparison-drift-ui.cjs 15987 after .tmp/set979.json
node tests/e2e/comparison-drift-ui.cjs 15987 failure .tmp/set979.json
node tests/e2e/comparison-drift.cjs 18986 pending .tmp/flow979.json
node tests/e2e/comparison-drift-ui.cjs 15987 success .tmp/flow979.json
node tests/e2e/comparison-shared.cjs 18986 15987
node tests/e2e/comparison-integrity.cjs 18986 after .tmp/affects979.json
# backend
.\gradlew.bat test --tests '*SharedAssetTest.savedAnalysisUsesCurrentSharedRevisionsAndOnlyDirectReferences' --tests '*SharedAssetTest.planIsVirtualAndSnapshotsSurviveOrdinaryChanges' --tests '*SharedAssetTest.planConflictsAreAtomicAndOwned' --tests '*SharedAssetTest.comparisonReceiptsRollbackAndCompete'
.\gradlew.bat bootJar
# frontend
npm.cmd run build -- --outDir ../.tmp/dist979
node --test tests/boundaries.test.js
~~~

## B. 영향 경로와 판정

[실제 API 단언](../../tests/e2e/comparison-drift.cjs) · [Chrome 단언](../../tests/e2e/comparison-drift-ui.cjs) · [서버 대조](../../backend/src/main/java/com/withly/changeplan/SharedChanges.java) · [공유 내역 렌더링](../../frontend/src/features/SharedChanges.jsx) · [조회·재시도](../../frontend/src/pages/Plans.jsx). 행의 근거는 뒤의 E1~E6을 참조한다.

| 검수 ID | 요구·경로 | 발생 조건 | 기대 | 관찰 | 증거 | 판정 |
|---|---|---|---|---|---|---|
| D06-01 | P03·S05 peer | 이웃의 모델과 버전 동시 변경 | 자산별 실값 대조 | 동일 비교 기준→교정 2, 1.0→3.0 두 행 | A1·E1 | 충족 |
| D06-02 | S05a peer | 연결을 남긴 보관 | 보유→보관 | owned→archived. 종료나 연결 해제로 오판하지 않음 | E1~3 | 충족 |
| D06-03 | P08 Scope.compare | 환경 이름과 양쪽 역할, 두 번째 환경 역할 변경 | 각 환경·사용 위치별 분리 | 이름과 역할 4행, 다른 환경 역할 1행 | E1 | 충족 |
| D06-04 | P08 tasks | 직접 작업 추가·삭제 | 양쪽 원문과 소속 | 신규 작업 added·빠진 작업 removed | E1·E3 | 충족 |
| D06-05 | F07 task | 동명 작업의 조건 및 참여자 | 작업별 대조 | 조건 1행, 참여 ID 1행, 다른 작업 내용 보존 | E1~3 | 충족 |
| D06-06 | I01·I04 edge | 관계 종류만·역전만·동시·추가·해제 | 방향과 끝점 일치 | 단독 3경로, 복합 3행. 원복 시 유효 | E1·E4 | 충족 |
| D06-07 | F04 Target | 동명 자산 셋, 두 환경 | 이름 병합 금지 | 14개 행을 키와 전후 값으로 연결 | E1~3 | 충족 |
| D06-08 | S05b·I04 | A→B→C, B 비용·C 모델·간접 작업 | 불필요한 만료 또는 노출 없음 | valid, 빈 배열. 변경 묶음에도 C·전용 작업이 없음 | E1·E4 | 충족 |
| D06-09 | P03 과거 기준 | 09.7.1 및 09.7.7 저장본 | 사실과 미기록 구분 | sharing 1건 또는 모델·버전·상태 미기록 3건 | E3·E4 | 충족 |
| D06-10 | U01 갱신 검토 | 확인 전 모바일·데스크톱 | 모든 전후값이 버튼 앞에 위치 | 390·1440에서 양쪽 원문·ID 대조 및 가로 넘침 없음 | E3 | 충족 |
| D06-11 | U02·S05c | 실제 기준 갱신 후 재분석 | 구 비교 유지 후 새 결과로만 결정 | PATCH 200·POST 201, 1→2→3, 유지 양식 복구 | E2·E3 | 충족 |
| D06-12 | S02·U02 | 오프라인 재조회·갱신 또는 실제 수정 충돌 | 비교와 세부 내역 보존, 결정 차단 | 오류 표시·전후값과 비용 유지, 실서버 409 STALE_BASE, 저장 불변 | E3 | 충족 |
| D06-13 | S05a | 자체 변경과 공유 조건 동시 | 두 내역 병존 | differences와 sharedChanges.conditions 모두 유지 | E4 | 충족 |
| D06-14 | 공유 환경 연결 자체 변경 | 이탈 및 신규 연결 | 환경별 제거·추가 식별 | removed → 본래 자산 다시 연결, 별도 환경 added | E4 | 충족 |

### E1. 한 번에 14개 항목을 바꾼 실제 검수

GET /api/v1/plans/{planId} 200의 latestComparison은 저장 응답과 같고 sharedChanges가 14건이다. 첫 환경의 A는 문서 편집기다. 다른 환경의 B와 추가 두 자산은 같은 표시명이다. 복합 계획 bf60594c, 분석 6d3e4ce3, 직접 공유 기준 환경 bea04d72, 공유 도구 6b87b3b8과 직접 상대 8242303c를 사용했다. 아래는 전체 UUID를 앞 여덟 자리로 줄인 검수용 표다. 서버 시험과 DOM은 전체 UUID를 썼다.

| 대상 | 저장 당시 | 현재 | 건수 |
|---|---|---|---|
| 첫 공유 환경·역할 | 환경 이름 변경 전, 공유 작성, 교정 | 이름 끝 ‘변경’, 검토 책임, 검토 보조 | 3 |
| 다른 공유 환경 | 보조 | 대조 | 1 |
| B | 기준 · 1.0 · 보유 | 교정판 2 · 3.7 · 보관 | 3 |
| 동명 ‘출고’ ① | PDF·서명, A | PDF·승인·교정 완료, A | 1 |
| 동명 ‘출고’ ② | 교정본, A+B | 교정본, A+341a8caa | 1 |
| 작업 소속 | 빠진 작업 · 제출 | 제거, 신규 작업 · 원본 확인 추가 | 2 |
| A·B | A → 사용함 → B | B → 의존함 → A | 1 |
| 동명 이웃 2건 | A → 사용함 → 341a8caa | 기존 연결 삭제, A → 설치됨 → f952ce2d 추가 | 2 |

교정 도구를 보관한 뒤에도 연결 자체를 지우지 않았다. 작업 조건과 참여자 배열은 이름이 같은 두 작업의 앞뒤 위치를 맞바꿔 시험했다. 작업 추가·제거를 하나의 이름 변경으로 추정하지 않았다. 별도 환경·자산·참여자·관계의 이전 값과 현재 값 전체를 각각 검증했다.

복합 표본에서 키를 잘라 비교하지 않았다. 공유 자산과 직접 연결 자산의 실제 저장 ID를 사용한 대조는 다음과 같다. 다음 가상 ID는 격리 DB에서 발급된 값이다. 외부 주소의 ID는 별도 검수 스키마에서 발급된다.

~~~text
환경 bea04d72-1192-49ed-b9b5-4c52c9c2ed05
A 6b87b3b8-3fbe-4881-a90e-b741912ad8fe
B 8242303c-bbe8-410d-9f55-2bebd6807356
동명 연결 제거 341a8caa-b4f7-467b-8548-671d5c0b8fe2
동명 연결 추가 f952ce2d-8839-4740-84f6-2ba4a5371dd6
~~~

### E2. 원본·기준·현재값의 MySQL 대조

가상 DB에서 CLI를 사용했다. 파일 경로·계정과 전체 토큰은 제출물에서 제외했다. JSON은 문자열 순서가 아닌 객체·배열 단위로 파싱했다.

~~~sql
SELECT id,SHA2(inputs,256),SHA2(result,256) FROM plan_comparison ORDER BY id;
SELECT p.id,p.revision,c.id,c.plan_revision,JSON_LENGTH(p.body,'$.decisions'),
       c.inputs,c.result
FROM change_plan p JOIN plan_comparison c ON c.plan_id=p.id
WHERE LEFT(p.id,8)='bf60594c' ORDER BY c.plan_revision;
SELECT id,name,task_data,relation_data FROM environment WHERE LEFT(id,8)='bea04d72';
SELECT b.id,b.name,b.model,b.version,b.archived+0,m.role_name
FROM asset b JOIN membership m ON b.id=m.asset_id
WHERE LEFT(m.environment_id,8)='bea04d72';
~~~

| 계획 | 저장 revision → 현재 계획 | 비교 ID | inputs SHA 앞 12자 | result SHA 앞 12자 | 결정 수 |
|---|---|---|---|---|---|
| 27fffe0b | 1 → 1 | 16da0b2b | 328541fa195a | c5d8743868f1 | 0 |
| bf60594c | 1 → 3 | 6d3e4ce3 | f176a529aac0 | cc3ecc5f0b0f | 0 |
| bf60594c | 3 → 3 | 993fe506 | 3378425178e0 | b4a433572fc1 | 0 |

- 수정 전 140개 비교 ID와 두 SHA 쌍 중 삭제·불일치 0개. 16da0b2b의 SHA-256 결과는 c5d8743868f124c05237dbfbc723aa16586c4e1e246bde9145f370e82a7362d3이다. 새 화면에서 갱신하기 전에도 이 결과를 조회한다.
- 기존 inputs와 result.snapshot, 최신 GET과 새 DB result를 각각 대조했다. 공유 이웃의 모델·버전·상태는 기준→교정판 2, 1.0→3.7, owned→archived였다. membership의 B 역할은 검토 보조다. 4개 직접 작업과 두 관계를 현재 환경 JSON에서 자산 ID로 필터링하자 새 기록과 같았다. 방향과 종류는 uses 두 관계에서 installed와 depends가 됐다.
- 최초 조회 대조는 갱신 전 ID를 갱신 후 latestComparison과 비교해 실패했다. 이번에는 과거 ID와 새 ID를 분리해 조회했다. 1번 결과와 3번 결과가 다른 것을 확인한 뒤 저장 당시 자료와 현재 행을 각각 검증했다. 직접 연결이 끊긴 자산을 보관 처리한 것으로 추정하지 않는다.

### E3. Chrome 실조작

- 수정 전 두 화면에서 저장 당시·현재 전후 구분이 없었다. 수정 후 동일 경로에서 모델과 버전 전후값을 확인했다. 모바일 터치 390×844, 데스크톱 1440×900에 각각 기본 2행, 복합 14행, 자체 변경 동시 1행, 부분 미기록 3행, 전체 미기록 1행, 실패 표본 1행, 무관 변경 0행을 확인했다. 화면별 region·전체 ID·관계 방향·작업 조건·참여 ID·보관 상태·미기록·역할을 실제 JSON과 대조했다. 기준 갱신 검토를 누른 뒤에도 내역 마지막 줄이 실행 버튼보다 먼저 나오고 가로 초과가 없었다. 빈 정상 사례는 유지 가능, 만료된 모든 사례는 유지안 버튼 0개였다.
- 실제 네트워크를 차단해 재조회와 갱신을 각각 실패시켰다. 이전 비교의 두 비용과 내역을 확인했다. 연결 복구 후 별도 HTTP로 기준 자산을 바꿔 실제 PATCH 409 STALE_BASE를 발생시켰다. e225f3b6 비교가 속한 계획 revision 1, 비교 본문, 기존 공유 변경 상세가 보존되고 유지안 차단이 계속됐다. 공유 정보 자체의 변경만으로 실패를 가장하지 않았다.
- 갱신 PATCH 200 후 revision 2에서 기존 비교는 남고 validity=expired, 공유 차이 0, 유지 결정 불가였다. 다시 비교 POST 201 후 새 revision 3·valid, 최신 직접 작업 조건과 이웃의 보관 상태가 반영됐다. 유지 결정 양식까지 열고 저장은 하지 않았다. 독립 가상 사례 7ee1d297→3e2b5b9a에서도 재현했다.
- 환경 셋업 실패 기록도 남긴다. 첫 로컬 프록시는 수정된 파일과 달리 이전 포트에 연결돼 GET에 필드가 없었다. 수정 서버와 경로를 대조한 뒤 전용 15987에서 2행 확인 후 진행했다. 비용 칸의 모바일 전용 선택자와 상세 전체를 혼용해 대조가 한 번 실패했다. 공통 비교 영역 대기와 같은 비용 칸 대조로 수정했다. 최초 완료 확인에서 상세의 ‘돌아가기’를 결정 양식에서도 기다려 실패했다. 실제 ‘유지 기록’ 양식으로 마지막 단언을 수정하고 새 자료에서 전체 성공 절차를 확인했다. 계획 API 동작을 바꾸지 않았다.

### E4. 직접 영향 회귀

- 74db30b3에서 종류 변경만, 방향 반전만, 직접 해제와 원상 복구를 분리했다. 동일 직접 작업의 조건 변경과 원래 자산의 개정이 겹쳐도 두 목록을 동시에 조회했다. 다른 작업 및 B→C 자료는 누락 검증용 음성 대조군이다. 간접 C 모델 변경·B의 결제만 변경은 valid 및 sharedChanges=[]였다.
- 구 데이터 639db17c(09.7.7)의 모델·버전·상태는 before=null, action=unrecorded로 세 행을 반환했다. 공유 구조 전체가 없는 3b406313(09.7.1)은 한 행만 미기록으로 나타냈다. 구 계획이 저장한 원문을 현재 데이터로 채워 넣지 않았다. 사용자 선택 직후의 응답 및 최신 상태를 분리한다.
- 기존 comparison-integrity after: 동일 작업 조건, 역할과 방향, 직접 영향·간접 제외, 갱신과 요청 재전송·유지 결정 연결 0979ae7f→5b5a1c07 확인. 같은 자료 묶음의 결제 원본 단언도 통과했다. D04·D05는 Costs, Charge, 계산 규칙과 브라우저 결제 행이 기준과 같아 [09.7.8의 전용 증거](Phase-09.7.8.md)를 재사용했다. 기존 35개 전체를 되풀이하지 않았다.
- comparison-shared: 실제 서버의 분석 409 INVALID_STATE와 기준·공유 환경 1/2/2, 요청 키 재사용 오류와 실패 후 입력·이력 보존 통과. 이 기존 시험의 일부 503과 재전송 충돌은 라우팅으로 만든 회귀 근거다. D06 신규 Chrome은 서버 응답을 합성하지 않고 네트워크 단절과 실제 409를 사용했다.
- Gradle 시험 전용 MySQL에서 직접 참조·기록 보존·소유 충돌·동시 요청 및 롤백 4개 통과. Vite 빌드 성공(580개 모듈). frontend/tests/boundaries.test.js는 처음 프런트 DAG·API가 통과했으나 SharedChanges에서 중첩 자료형을 직접 import해 서버 모듈 검사에 실패했다. 기존 CurrentConfiguration·EnvironmentService만 import하고 내부 타입을 부모로 한정했다. 검사 수정 없이 세 건 통과. 최종 bootJar에서 javap -p -c로 변경 클래스 및 내부 클래스 5개의 명령이 사전 시험 빌드와 일치했다. 새 허용 목록·모듈·의존성·테이블·계산 규칙을 추가하지 않았다.

### E5. 최소 실행 자료와 호출

재현 파일은 가상 데이터 전용이다. response 주입과 외부 쓰기가 없도록 API는 승인된 로컬 시험 주소만 지정한다. 기준 JAR에서도 계획 준비와 상태 조회는 기존 도우미를 사용한다. 과거 규칙의 표본은 A의 예전 가상 저장 기록을 이용했다. profiles 초기 단언은 첫 환경·첫 작업만 읽어 다른 작업의 조건이 나왔다. 이후 환경 ID와 동명 작업의 참여 자산을 구분하고 원래 기대인 PDF·서명을 그대로 검사했다.

~~~text
POST /api/v1/plans/{id}/analysis     201   saved 16da0b2b
GET  /api/v1/plans/{id}             200   validity=expired, differences=[], sharedChanges=2
GET  /api/v1/plans/{id}             200   14 fields, comparisonId=6d3e4ce3
POST /api/v1/plans/{id}/decisions    409   INVALID_STATE (기존 유지)
PATCH /api/v1/plans/{id}            200   revision=2, validity=expired
POST /api/v1/plans/{id}/analysis     201   revision=3, 993fe506
GET  /api/v1/plans/{id}             200   validity=valid, sharedChanges=[]
~~~

과거 버전 09.7.7 자료에는 name·role·edge만 있어 그 당시 이웃의 모델·버전·보관 여부를 지금 값으로 가정하지 않는다. 임의의 DB 직접 삽입이나 상태 강제 전환은 없다.

### E6. 검수 링크와 빌드

[검수 홈](https://bikes-tract-thru-roland.trycloudflare.com/) · [직접 모델·버전](https://bikes-tract-thru-roland.trycloudflare.com/environments/7bcd647b-8131-4caf-b5fa-cb5e8f493b2a/plans/fa8a09c9-ce90-416f-914e-128821684b21) · [두 환경 14건](https://bikes-tract-thru-roland.trycloudflare.com/environments/9db8774b-6e21-41d4-bb9d-fb9d44c40ffa/plans/5a513842-e3f9-40ed-9a52-8e1d0fdf7af3) · [자체 기준과 공유 변경](https://bikes-tract-thru-roland.trycloudflare.com/environments/78d5c5b0-5229-42a2-99e8-935e61cb95b9/plans/9cfa1d0a-b719-4d3c-a9b4-f2eb4ee6e53b)

기존 가상 이력 60개를 전용 스키마로 복제했다. 별도 루프백에서 새 표본을 준비한 후 승인된 검수 터널의 읽기 전용 게이트만 전환했다. 기존 스키마는 유지했다. 최종 JAR SHA-256 ADF6A066D373FA83490A28B64A31F10E6D90651D220545F1A00796CC4D0C36A4. 외부 실제 HTTPS에서 Chrome으로 세 링크의 HTML과 JS 파일 바이트, 이전 링크와 새 GET 200, 갱신 직전 실제 2·14·1행, 유지 결정 미노출을 확인했다. POST analysis, PATCH 및 DELETE 405, GET 본문 전후 동일. 검수용 주소는 임시 터널이 동작할 때 유효하다. 실제 성공·결정·실패 조작은 외부에 쓰기 경로를 열지 않고 격리 서버에서 수행했다.

현재 샘플의 공개용 비교 ID는 직접 변경 01e9176b, 복합 변경 34536813이다. 시료에는 가상의 동명 자산과 작업이 포함돼 있다. URL로 들어간 뒤 ‘기준 갱신 검토’에서 내역을 확인한다.

## C. 결함별 처리 기록

| ID | 재현·원인 | 수정 범위 | 수정 전후 | 직접 회귀 | 상태 |
|---|---|---|---|---|---|
| D06-기준 | 같은 게이트에서 모델·버전 변경 시 고정 기준 차이는 없고 공유 정보는 만료 문자열 하나로 압축 | PlanService 조회와 SharedChanges 대조. Snapshot.matches와 만료·결정 조건 보존 | 16da0b2b에서 빈 내역→두 필드, 14개 복합 상세 | E1~4 | 충족 |
| D06-검토 | 로컬 환경 기준만 노출하고, 실패 재조회에서 키 교체로 이전 정보가 사라질 수 있었음 | Plans.jsx와 SharedChanges.jsx, 같은 경로와 계획 ID만 조회 실패 보존 | 두 화면에서 검토 전·중 구체값 확인, 실패 후 제한 유지 | E3·E4 | 충족 |
| D06-이력 | 이전 상태를 현재 정보로 추정할 위험 | 상태 필드가 없는 구 근거와 구조 자체가 없는 자료를 분리 | 미기록과 미입력·신규·제거 분리, 원본 해시 140건 일치 | E2·E4 | 충족 |

## D. 남은 검증

| ID | 사유 | 시도와 증거 | 잔여 조건 | 이후 |
|---|---|---|---|---|
| 원격 CI | 미검증 | 전용 시험과 외부 검수 | 승인된 SHA의 자동화 결과는 별도 | 푸시와 독립 |
| N01·N02 | 해당 없음 | 09.7의 변경 판단 및 결정까지 | 적용·이력, 보안 SEC-01~09, 전체 안정화 제외 | 후속 승인 |

모든 데이터를 과거 값으로 복원하는 기능은 범위 밖이다. 구조상 작업 고유 ID가 없으므로 동명 항목에서 대조가 하나로 정해지지 않으면 각각 해제·추가로 표시한다. 이전 규칙에서 누락된 사실과 관계 밖의 정보는 여전히 알 수 없다. 검수 정보는 조회 순간 기준이며 클라이언트 재시도는 기존 revision 및 요청 영수증을 따른다. 조회 실패 시 마지막 확인한 화면을 유지하되 결정은 보수적으로 차단한다.

## E. 종료 판정

D06 영향 ID 14개 충족. 부분 충족·미충족·필수 미검증 0. [09.7.8](Phase-09.7.8.md)의 결제·직접 연결 입력과 이전 다른 승인 근거 중 계산·이력·화면 입력이 달라지지 않은 경로만 재사용했다. 필수 종료 범위 충족으로 09.7 종료 가능하다. 09.8과 다음 안정화 범위는 승인 대기다.

변경 파일은 changeplan/Plan.java·PlanService.java·SharedChanges.java, pages/Plans.jsx·features/SharedChanges.jsx, openapi.yaml, API 규약·데이터 사전·이 보고서·ROADMAP·CHANGELOG 및 두 drift 시험이다. 루트 기획 자료는 역할을 유지했다. 화면은 승인된 기존 환경과 비교 구성을 활용했다. 종료 전 오류를 수정하는 작업이며 다음 단계의 실제 구성 변경이나 보안 정비를 시작하지 않았다.
