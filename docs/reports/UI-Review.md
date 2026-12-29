# Withly · Phase 09.1 UI 개편 검수

## 수행과 기준

기준은 로컬 09.1의 정식 앱이다. 비교 전 임시 터널을 닫은 뒤 기존 숲 장면, 읽기 중심 표본과 검수 환경을 별도로 보존했다. HANDOVER, Phase 00~05 승인 문서와 Instruction-Compliance-Checklist의 기획 이관 내용을 대조했다. 최초 통합 지시문 단독 원본은 찾지 못해 원문 전체 일치는 미확인이다. Phase 06~06.4는 제외했다. 이전 01 승인과 이번 검토를 구별한다.

## 문제와 근거

[작품별 URL과 원본 조작](../design/references/REFERENCE-MAP.md) · [정보 구조](../design/Information-Architecture.md) · [시각·상호작용 규칙](../design/design-system/Environment-Review.md)

| 기존 불편 | 관찰과 실제 위치 | 확인 방법 |
|---|---|---|
| 활동 하나로 고정된 첫 화면 | Cofounder와 Ligne의 장면과 분류 위계 → Library.Home의 목적, 보유 자산, 변경 검토 진입 | home, purpose, review |
| 여러 환경의 입력란 동시 노출 | Studio Hagen Hall, LocalCan, Motion의 선택 전환 → Library.Environments의 선택 목록과 Forms.Room의 단일 목적 작업 영역 | environments, linked, connect |
| 공유 자산의 영향 범위 확인 어려움 | Dub의 선택 맥락, Koto의 필요 시 노출 → Library.Assets의 역할별 링크와 Room의 공유 환경 이동 | assets → linked → review |
| 제품 조건과 정보 근거 구분 | Ligne 분류, Apollo의 조건 정렬, Clara Kirkpatrick의 방향 이동 → Catalog.Search, Details, Results | physical → search → detail → 목록 초점 |
| 폼이 작업 전부터 노출 | Motion의 열림과 위치 피드백 → Forms.Entry의 요청 시 입력과 main 메뉴 표식 | 키보드 열기·취소, 오류 후 재제출 |

## 구조와 범위

app → pages → features → shared. Pixel은 표현 전용이다. Library가 라우트 선택을 관리하고 Entry와 Room은 기존 Zustand 저장 경로를 호출한다. Catalog는 기존 조회 훅에서 목록과 상세를 가져온다. 검색 양식과 결과가 같은 React 키를 사용해 이전 검색창이 남던 문제를 결과 전용 키로 분리했다. 유형 전환 중 기존 SL-3 행이 먼저 잡히던 시험은 URL과 두 번째 행 제거를 기다린 후 기존 1건 단언을 유지한다. 환경 시험은 한 번에 하나를 열어 두 역할을 각각 조회한다.

기존 React Router, Motion, Zustand와 CSS를 사용한다. 패키지·잠금·서버·OpenAPI·마이그레이션 변경이 없다. Spring Boot의 읽기 3개와 공유 자산 작업 8개를 사용한다. 후보 조회는 보유로 전환하지 않는다. 변경 전 검토는 현재 역할과 함께 사용하는 환경을 확인한다. 분석·비용·계획·이력·AI 호출은 후속 승인 범위다.

## 실제 검수

Chrome 1440×900 및 390×844, 로컬 Spring Boot와 별도 MySQL 8.4, Flyway V1·V2. 개편 전후의 표본 5종에 대해 개인 데이터가 빈 경우와 자산 8개·환경 4개·연결 10개인 경우 API 스냅샷이 각각 일치했다. 촬영, 원격 작업, 발효 관찰, 외국어 연습에 공유 자산, AI 혼합, AI 없는 디지털 구성, 물리 제품 전용, 빈 구성을 배치했다. 기존 독서 자료는 격리 DB에 다시 생성해 이름·유형·목적·역할과 관계를 대조했다. 새 ID는 비교에서 제외했다.

| 390px 내 환경 | 개편 전 | 개편 후 |
|---|---:|---:|
| 기존 독서 표본 | 1642px | 932px |
| 다양한 목적 표본 | 2189px | 1017px |
| 다양한 목적 표본의 초기 양식 | 5 | 0 |

입력은 필요할 때 열며 환경 선택은 남는다. 동일 표본의 내 자산은 공유 역할 링크와 필터가 추가돼 1370px에서 1643px로 길어졌다. 이 부분은 긴 목록의 사용성 검토가 필요하다.

- frontend test 4건 통과. Vite 빌드 성공. Motion 모듈의 use client 지시문 번들 경고가 있다.
- tests/e2e/phase08.cjs를 빈 전용 스키마에서 실행했다. 최종 종료 코드 0, 요청·응답 11개 작업 관측, 오류 계약·페이지·중복 방지·재시도·리비전·재시작·공유 해제 및 다른 환경 보존·4유형·5상세·조회 전후 불변 통과. 오류를 유도한 시험의 서버 경고와 모션 감소 안내가 기록됐다.
- 390px 터치 에뮬레이션에서 다른 환경 선택과 검토 이동, 자산 등록 버튼 Enter → 이름 초점 → Escape → 버튼 복귀 확인. 모션 감소 조건과 결과 링크 초점 회귀 통과. 개편 후 5개 화면에서 390px 및 1440px 가로 넘침 없음. 실기기 및 스크린 리더 전수 시험은 미실시다.
- 검수용 MySQL에서 super_read_only=1, 루프백 게이트가 GET과 HEAD만 허용한다. 임시 HTTPS에서 네 경로와 주요 조회 200, Chrome 두 너비에서 전체 다섯 화면과 상세 진입과 출처 표시, 자산 경로 POST·PATCH·PUT·DELETE 각각 405 확인. 쓰기 시험은 로컬에서 수행했다.
- 비교 자료는 로컬 Withly-UI-Review.zip의 INDEX.md에 정리한다. 상용 작품 캡처와 개인 정보, 환경 키 및 터널 정보는 배포 자료에서 제외한다.

## 판정

사용자 검토 대기. 최초 지시문 별도 원본 대조와 실기기 검수는 미완료다. 이번 검수는 09.1의 화면 범위이며 사용자 승인 이후 다음 단계를 결정한다.