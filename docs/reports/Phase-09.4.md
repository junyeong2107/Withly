# Phase 09.4 · 현재 환경 상태 구성 및 조회

기준 main 95911d40a5693c6f2de76d3221f1d2d766209215. 승인 범위는 저장된 환경과 참조 자산의 현재 정보 확인이다.

## 기획 의도와 구현

촬영과 편집 환경에서 한 도구를 서로 다른 역할로 쓸 때, 한쪽에서 도구 정보만 바꾸면 환경의 연결과 수정 번호는 유지된다. 사용자는 어떤 모델로 어떤 일을 하는지와 다른 환경에서 맡는 역할을 함께 확인할 수 있어야 한다. 그래서 환경 하나의 revision으로 모든 정보가 최신이라고 판단하지 않고 자산별 revision을 같이 표시한다. 구독하지 않음과 확인하지 못함을 구분하고, 입력하지 않은 모델·버전·보유 정보는 미입력으로 남긴다. 미확인 조건의 충족 여부를 추정하지 않는다.

[현재 구성 조회](../../backend/src/main/java/com/withly/environment/CurrentConfiguration.java)는 [기존 GET의 선택 응답](../api/API-Conventions.md)으로 제공한다. 환경과 자산을 서로 다른 시간에 받아 합치는 문제를 피하려고 [같은 읽기 트랜잭션](../database/Data-Dictionary.md)을 사용했다. [호출 방향](../architecture/Dependency-Map.md)과 실행 작업 14개를 유지했다. [현재 상태 화면](../../frontend/src/features/CurrentState.jsx)은 편집 폼의 입력값을 조회 요청에 보내지 않는다. 전환·재조회 시 기존 요청을 취소하고 실패하면 오류와 재조회 동작을 제공한다.

## 직접 확인

- 실제 MySQL과 Spring Boot에서 [SharedAssetTest](../../backend/src/test/java/com/withly/SharedAssetTest.java)의 currentStateTracksSharedAssetRevisions와 ownerAndConstraints가 통과했다. 2개 실행, 실패·오류·건너뜀 0. 첫 시도는 격리 서버의 qa92를 가리켜 DB 이름 안전 검사에서 중단했다. 전용 withly_test를 지정해 실행했다. 다른 작업 공간 404, 잘못된 view 400, 기본 GET의 수정용 ETag와 현재 조회의 no-store를 확인했다.
- 별도 검수 스키마에서 SQL로 환경 ID·이름·목적·revision과 작업 2건, 조건, 방향 관계 1건, 연결 역할과 자산 2건의 이름·모델·버전·보유·보관 상태 및 revision을 읽고 실제 HTTP 응답과 대조했다. 모두 일치했다. 기본 응답과 현재 응답의 OpenAPI 계약도 각각 확인했다.
- Chrome + Vite + Spring Boot에서 빈 환경과 공유 환경 두 개를 확인했다. 공유 자산의 모델 L94와 버전 9.4, 보유 상태 변경 후 환경 revision은 3을 유지하고 자산 revision은 0에서 1로 바뀌었다. 다른 환경에서도 같은 최신 자산과 개별 역할을 확인했다. 보관한 두 번째 자산은 구성을 유지했다. 보유 상태 미입력, 구독 미확인과 구독 안 함, 조건 미확인, 작업 조건 두 개, 출발·대상 방향을 확인했다.
- 편집 중 초안 DRAFT는 저장 상태에 섞이지 않았고 현재 상태 재조회 후에도 입력란에 남았다. 조회를 한 번 중단시켜 이전 모델 표시가 사라지고 재시도 후 복구되는 것을 확인했다. Chrome 페이지 오류 0건. 모듈 경계와 실행 계약 Node 3건 통과.

## 남은 범위

조회는 요청 시점의 저장 상태이며 실시간 구독이나 과거 판본을 제공하지 않는다. 분석·호환성·비용·작업 충족 판단 및 가상 계획은 후속 승인 범위다. 전체 회귀, 기존 Chrome 안정화, 원격 UTF-8 검사와 푸시는 이번 작업에서 수행하지 않았다.
