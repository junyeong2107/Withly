# Phase 09.5 · 근거 적용 범위 보완

기준 5faefd2. 공유 도구의 다른 판본에 관한 근거가 개인 환경의 실제 작업과 관계를 잘못 확정할 수 있어 적용 범위를 보완했다. 이 변경은 P05 판정과 이를 소비하는 필수 작업에 한정한다.

## 변경 전과 후 · 실제 HTTP

로컬 격리 MySQL 8.4와 Spring Boot에서 두 자산을 연결했다. Editor-A 3.10.2 → Host-B 2.5 관계를 환경 revision 3에서 설정했다. 각 자산의 revision은 0이었다. 모두 가상 검수용이다.

- 변경 전: 기준 커밋에서 HTTP PATCH /api/v1/environments/{environmentId}에 If-Match "3", 대상 R:0, 결과 pass, 입력 근거의 판본 Other-C 9.0, 확인일 2024-02-01, 지역 KR, 규칙 버전 1을 보냈다. 적용 모델·범위는 없었다. PATCH 200, 같은 경로 하위 GET /compatibility 200, revision 4에서 호환이 반환됐다. confirmed()는 자료 유형과 확인일·판본·지역의 유무만 확인했다.
- 변경 후: 같은 형식과 실제 모델·버전, 동일하게 범위가 없는 근거를 별도 검수 환경에서 보냈다. PATCH 200, GET 200, revision 4에서 미확인과 모델·버전 범위 재확인 안내를 확인했다. 과거 JSON의 문장이나 현재 값에서 적용 범위를 추측하지 않는다.

[실제 HTTP 요청 시험](../../tests/e2e/evidence.cjs) · 17건 모두 기대값과 일치. 각 행은 저장 PATCH와 판정 GET을 모두 확인한다. 검수 DB 전용 서버를 준비한 뒤 루트에서 node tests/e2e/evidence.cjs 18996으로 실행한다. 새 검수 데이터가 생성된다.

| 환경 revision | 대조한 범위 | 판정 |
|---|---|---|
|4|기존 형식, 적용 범위 없음|미확인|
|5|출발 [3.9,4), 대상 2.5.0|호환|
|6~9|양쪽 각각 모델 불일치, 대상 누락, 출발 버전 조건 누락|각 미확인|
|10|출발 >=3.10 <3.11, 대상 (2.4,2.5]|호환|
|11~15|3.10.2 상한 제외, 대상 >=2.6, 양쪽 역전, 3.x, 2.5-RC1|각 미확인|
|16|같은 요구를 같은 범위에서 통과·실패로 확인|미확인 · 충돌 안내|
|17~20|다른 모델의 실패, 유효한 실패, 조건 명시, 정상 근거 복원|미확인, 비호환, 조건부 호환, 호환|

## 구현과 직접 시험

[판정 서비스](../../backend/src/main/java/com/withly/analysis/Assessment.java)가 자산 ID로 각각의 근거를 찾아 [숫자 버전](../../backend/src/main/java/com/withly/analysis/VersionRange.java)으로 비교한다. [입력](../../frontend/src/features/AnalysisInputs.jsx)에서 확인 대상을 바꾸면 기존 적용 범위를 비운다. [요청 규칙](../api/API-Conventions.md) · [저장](../database/Data-Dictionary.md) · [모듈](../architecture/Dependency-Map.md). 새 DB 열·라이브러리·API는 없다.

Gradle에서 AnalysisTest 세 건과 SharedAssetTest.savedAnalysisUsesCurrentSharedRevisionsAndOnlyDirectReferences 한 건이 통과했다. 정확한 버전, 숫자 구간, 열린·닫힌 경계, 구문 오류, 이전 근거, 출처 부족, 지원 종료, 충돌과 작업의 연결 자산별 근거를 확인했다. Node의 로컬 import 및 모듈 경계 두 건도 통과했다.

실제 Chrome에서 출발·대상 범위를 읽고 대상만 2.5.0에서 >=2.6으로 저장했다. PATCH 200, 새로고침 후 미확인과 재확인 문구, 수정값 유지 및 페이지 오류 0건을 확인했다. 기존 검수 앱의 개발 서버 잠금으로 신규 화면이 처음 열리지 않아 별도 루프백 포트를 사용했다. 기존 Chrome 안정화와 전체 회귀는 수행하지 않았다.

검증 가능한 것은 입력한 자료의 명시적 적용 범위이며 발행처 진위나 임의 문장 해석은 범위 밖이다. 기존 정보가 빠져 있다면 판정 근거 입력에서 양쪽 범위를 직접 확인해야 한다. 별도 푸시 승인 대기다.

## 독립 인코딩 검사

프로젝트 루트에서 node scripts/check-utf8.cjs와 node scripts/check-utf8.cjs --staged를 각각 독립 실행했다. 전체 작업 트리 157개와 전체 인덱스 157개 텍스트 파일이 모두 종료 코드 0으로 통과했다. 원격 실행은 검증 범위에서 제외했다.
