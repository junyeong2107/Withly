# Phase 09.3 · 환경 구성과 공유 역할

기준 main f219368. 사용자 승인 범위는 F01·F02와 F07의 구성 저장까지다.

## 기획 의도와 결정

한 자산을 독서와 촬영 등 여러 목적에서 다른 역할로 쓸 수 있어 환경별로 역할과 작업을 바꿀 수 있게 했다. 실물과 AI 도구를 함께 쓰거나 디지털 서비스만 선택할 수도 있다. 필요한 조건을 모르는 경우 빈 목록과 미확인 표시를 사용한다. 환경 이름·목적은 빈 구성에서도 저장하며 별도 역할 변경으로 다른 환경이나 자산 원본을 덮어쓰지 않는다.

작업과 관계는 기존 Setup 배열 단위로 보내므로 별도 식별자를 만들어 외부에 노출하지 않고 환경 한 행에 저장한다. 공통 기준 revision으로 경합을 막는다. 해제 시 작업명과 사라지는 관계 수를 먼저 알리고 해당 환경의 연결만 정리한다. 보관 후 기존 연결 보존, 신규 연결 제한을 유지한다.

[요청·오류](../api/API-Conventions.md) · [저장 단위](../database/Data-Dictionary.md) · [호출 방향](../architecture/Dependency-Map.md)

## 직접 검증과 오류 수정 근거

코드 근거는 [환경 서비스](../../backend/src/main/java/com/withly/environment/EnvironmentService.java), [편집 화면](../../frontend/src/features/Configuration.jsx), [격리 시험](../../backend/src/test/java/com/withly/SharedAssetTest.java), [요청 검사](../../tests/e2e/phase08.cjs)다. 모듈 경계와 V1~V4는 유지했다.

- 09.2 기준 jar와 기존 OpenAPI로 13개 식별자를 확인했다. probeContract의 10개 외에 환경 단건 GET과 카탈로그 분류·검색·상세를 별도 호출했다. 독립 호출 보조 코드에서 최초 12개 기록에 빠진 environment GET을 추가했다. UTF-8 137개 파일 통과. [기존 원격 실패](https://github.com/junyeong2107/Withly/actions/runs/52662824039)의 목록 복귀 필터 0/1 및 SL-3 안정화는 Phase 10으로 유지한다.
- 격리 MySQL 8.4에서 Flyway V4 → V5 1건 적용. 이관 직전 환경 7개, revision 합 9, 연결 1건, 요청 기록 27건이었다. 기존 환경 7개를 빈 배열로 초기화했다. 기존 역할 camera 1건과 해당 revision 1, 이전 등록 영수증 legacy 1건을 재조회했다. 환경 생성 키 재전송은 수정 후에도 최초 스냅샷을 반환했다.
- 환경 PATCH와 나머지 13개를 실제 Spring Boot에서 Playwright HTTP로 호출하고 OpenAPI에 응답을 대조했다. tests/e2e/phase08.cjs의 probeContract와 GET 추가 호출로 관측한 ID는 assets, environments, register, create, link, detach, editAsset, archive, asset, environment, categories, search, item, configure이다. 전체 Chrome 실행과 분리한 결과다.
- MySQL SharedAssetTest의 configurationIsScopedAndDetachIsLocal, configurationRejectsOtherWorkspacesAndUnlinkedReferences, simultaneousConfigurationUsesOneRevision 통과. 첫 시도에서 생략한 목록까지 400으로 처리하고 이름 충돌이 500으로 반환됐다. 요청 필드에서 명시적 null만 거부하고 이름 변경은 목적 조회 이후로 옮겨 명시적 flush에서 충돌을 처리했다. 이후 생략 허용, 중복 이름 409와 원본 유지, 동시 요청 200·409, 타 소유 및 미연결 ID 404를 확인했다. 네 유형·역할·동일 저장·보관·공유 환경 분리와 해제도 포함한다.
- 별도 HTTP에서 역할 중복·공백, 작업의 중복 자산과 공백 조건, 자기 관계·임의 유형·중복 관계, 명시적 null 등 8건과 헤더 누락 400을 확인했다. 지난 기준은 409와 현재 revision, 보관 후 기존 작업 조건 수정은 200, 신규 관계는 409였다. 두 목록을 비워도 자산과 역할은 유지됐다.
- 실제 Chrome과 Vite에서 빈 환경 저장, 보유 자산 두 개 연결, 다른 환경 역할 확인, 이름·목적·역할 및 작업 조건과 사용 자산 등록, 관계 유형 변경, 새로고침과 선택 유지, 조건 비우기, 해제 취소·확정, 작업 제거를 실행했다. revision 0에서 6까지 진행했고 원본 자산과 다른 환경의 GET 응답은 동일했다. 중복 환경 이름과 외부 동시 수정으로 실패했을 때 입력 초안을 유지하고 원본을 덮어쓰지 않았다. 다시 조회 후 선택한 환경과 서버 목적을 재확인했다. 브라우저 예외 0건. 경계·계약 Node 3개 통과.

09.3은 로컬 검토 대기다. 원격 CI와 전체 Chrome 회귀는 미실행이다. 환경 평가, 호환성·비용 판정, 변경 계획 및 생애주기 이력은 후속 승인 범위다.

## 공통 식별자 검증 · 기준 6bdf3d5

실제 Spring Boot HTTP에서 POST /api/v1/environments/{environmentId}/assets의 assetId에 JSON null을 전달하면 UUID 변환 중 예외가 발생해 500 SAVE_FAILED로 응답했다(SharedAssetTest.java:206). Checks.id에서 변환 전 null을 거부하도록 수정했다.

- assetIdentifiersInEnvironmentRequests에서 null, 빈 문자열, bad-id, 축약형 1-2-3-4-5는 모두 400 INVALID_INPUT이다. 대문자 UUID는 201이며 기존 소문자 ID로 연결됐다.
- 환경 PATCH의 roles[].assetId, tasks[].assetIds[] 원소, relations[].fromAssetId와 toAssetId에 각각 null을 보냈다. 네 요청 모두 400 INVALID_INPUT이고 환경 revision은 1로 유지됐다.
- ownerAndConstraints와 configurationRejectsOtherWorkspacesAndUnlinkedReferences를 포함해 격리 MySQL에서 3건 통과(실패·오류·건너뜀 0). 소유 범위 밖의 404 정책을 유지했다.
- UTF-8 작업 트리와 스테이징 검사 통과. 로컬 시험 범위는 위 세 메서드다.
