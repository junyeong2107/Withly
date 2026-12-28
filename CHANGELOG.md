# Withly 변경 이력

## Phase 06.5 · 진행 중

승인된 C 흐름과 B 범위를 기준으로 로컬 설계 착수. 인계 당시 상태는 HANDOVER에 보존한다.


구조 초안은 기획·독립 IA → 조사와 검수 → 분리된 prototypes, 정식 frontend → REST → backend 내부 업무 모듈 → MySQL 순으로 경계를 둔다. 한 자산을 여러 환경에 연결하기 위해 환경에서 자산을 참조한다. 변경 계획이 분석과 이력 기록을 조정한다. API와 DB 문서의 소유 범위를 이 경계에 맞춘다.


[모듈](docs/architecture/Dependency-Map.md), [개념 모델](docs/database/ERD.md), [REST 후보](docs/api/Endpoint-Matrix.md) 작성. 정식 계약 확정은 08에 수행한다.


## Phase 06.5 · 사용자 검토 대기

네 지정처의 [선정 기록](docs/design/references/REFERENCE-MAP.md) → [독립 시안 3개와 전후 비교](docs/design/reviews/REVIEW.md) → [실측·준수표](docs/reports/Phase-06.5.md). 픽셀 장면·도구·비용 눈금과 일반 글꼴의 비교 정보를 결합했다. 검토 대상은 세 시안의 첫 화면과 대표 조작이다.


## 사용자 선택 · 숲 픽셀 그림

다섯 번째 그림인 숲이 보이는 독서 공간을 시안 01의 기본 장면으로 지정했다. 장면 번호와 비교 대상·아이콘을 함께 맞추고 화면과 영상을 다시 기록했다. 선택 범위는 해당 그림이다.

## 사용자 결정 · 01안 채택

숲이 보이는 독서 공간으로 시작하는 [01안](prototypes/phase-06.5/concept-01/index.html)을 Withly의 디자인 방향으로 채택했다. 02·03은 검토 기록으로 보존한다. 나머지 UI·UX 수정과 Phase 07 흐름 검증은 후속 작업으로 남겼다.

## 현재 기준 · Phase 06.5 종료와 07 진입 승인

숲이 보이는 독서 공간과 ‘책을 읽는 시간’을 유지하는 01 레트로 픽셀 방향이 승인되어 Phase 06.5를 종료하고 Phase 07 통합 프로토타입 제작과 검증에 진입한다. 출시 디자인은 향후 사용자 요청에 따라 수정한다. 02의 자산 재사용과 03의 조건 비교 동작만 검토한다. 06~06.4는 계속 제외한다. 비공개 GitHub main의 인계 기준은 52b97f9다. React·Spring Boot 정식 앱, REST 실행과 MySQL 연동은 아직 없으며 실기기와 실사용자 검증은 남았다. 기존 기록과 충돌할 때 이 승인 내역을 우선한다.


52b97f9 시점의 AGENTS·README·ROADMAP·CHANGELOG·Phase-06.5 보고서 끝 제목과 문단은 6780a18에도 물음표로 저장됐다. 이 다섯 곳은 선택 대화에 근거해 재작성했다. UTF-8 재저장만으로 원문을 복원할 수 없었다. Windows에서는 파일에 직접 UTF-8을 지정하고 바이트를 다시 검사한다.

## Phase 07 · 검토 요청

인코딩 복구·승인 문서 직후 중단됐던 Phase 07을 이어서 세 진입점과 공유 비용, 판정, 계획 결정, 명시 적용, 보류와 실패 복구, 개인 결과 및 공개 복제 사례를 검증했다. Playwright 시험 의존성과 잠금 파일, 녹화와 비교 증거를 추가했다.

[실행](prototypes/phase-07/index.html) · [데스크톱과 모바일 기록](docs/design/reviews/phase-07/index.html) · [보고서](docs/reports/Phase-07.md)
