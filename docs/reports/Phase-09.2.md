# Phase 09.2 · 보유 자산 관리

기준 main 7d6249f. 사용자 결정에 따라 09.1 기능 구현을 종료하고 기존 Chrome SL-3 검색 대기 실패와 안정화는 Phase 10에 보류한다. 이전 실패 기록은 유효하다.

## 의도와 구현

물리 제품과 소프트웨어·AI 도구·디지털 서비스를 독서·촬영 등 여러 목적에서 재사용한다. 모델이 같아도 개별 소유가 가능하므로 이름·모델·표본이 일치하면 기존 자산으로 이동을 안내하고 병합하지 않는다. 카탈로그는 등록 초안만 제공하고 확인 후 개인 정보만 저장한다. 참고 항목 공개 중단 후에도 개인 상세와 기존 연결은 남는다.

[API](../api/API-Conventions.md) · [V4](../database/Data-Dictionary.md) · [의존 방향](../architecture/Dependency-Map.md). 제조사·모델·버전·에디션·요금제·보유 상태·구독 여부는 선택이다. 구독 미확인과 구독 안 함을 구분한다. 가격·통화·청구 근거는 후속 Charge 입력과 계산 단계에 남기며 현재 요금제에서 금액을 추정하지 않는다. 보관은 역할과 기존 환경을 보존한다. 복원·생애주기 사건·환경 판본과 09.3 관계 확장은 제외했다.

## 직접 검증

- 격리 MySQL 8.4의 V3에 자산 revision 4, 환경 역할 camera, 이전 등록 영수증을 넣고 Spring Boot Flyway V4 적용 후 각각 4, 1건, 1건을 조회했다. 두 참조 열의 정렬 규칙 일치 확인. 같은 키 재전송은 최초 revision 0과 원 ID로 201을 반환했다. 기존 개발 DB는 사용하지 않았다.
- 실제 HTTP에서 네 유형의 최소 입력, 같은 모델 별도 ID, 확장 입력 재전송, 키 재사용 거절, 잘못된 UUID·없는 항목·유형 불일치, 개인 수정 후 공개 DTO 불변을 확인했다. 격리 표본 비공개 전환 후 신규 404, 기존 개인 자산 수정 성공. 같은 revision의 병렬 PATCH는 200과 409였다.
- SharedAssetTest의 contractsAndErrors, ownerAndConstraints, archivedAssetKeepsSharedRolesAndRejectsNewLinks, oldRegistrationReceiptReplaysWithoutOptionalFields, privateCatalogItemAndWrongTypeCannotBeRegistered 통과(3+2). 타 작업 공간 404, 두 환경 역할 유지·신규 연결 차단·한쪽 해제, 오래된 기준 409와 최신 반복 보관 204 확인. 최초 시험은 DB 이름 안전 검사에서 qa92를 거부했고 전용 withly_test로 교정했다.
- frontend/tests/boundaries.test.js 세 건 통과. 기존 phase08.cjs의 probeContract만 Playwright 요청으로 분리 실행해 PATCH ETag·선택값 해제·409 및 DELETE 204와 상세 상태를 검증했다. 첫 페이지 시험에는 두 행 이상이 필요해 격리 데이터를 준비했다. 13개 전체 관측은 원격 통합 시험 대상이다.
- Chrome + Vite + 실제 서버에서 카탈로그 초안 → 등록 → 상세 → 모델 수정 → 재조회 → 보관, 직접 등록 → 응답 유실 → 같은 키로 한 건 유지, 취소·외부 수정 후 충돌, 저장 성공 후 목록 오류 → 조회만 재시도 경로를 확인했다. 기존 검증을 위한 일괄 캡처는 생성하지 않았다.

로컬 직접 검증까지 완료했다. 전체 CI·성능·다중 해상도·SL-3 안정화는 미검증이다. 다음 승인 후 원격 실행 결과는 git rev-parse HEAD와 대조한다.
