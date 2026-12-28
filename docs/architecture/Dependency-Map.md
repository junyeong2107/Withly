# 공개 호출 경계 초안

| 호출자 | 허용 대상과 입력 | 정책 책임 |
|---|---|---|
| changeplan | environment 기준 구성·연결 변경, analysis 평가, lifecycle 기록 | F04/F08 차이·결정·명시적 적용 트랜잭션 |
| environment | asset 소유 자산 조회·변경, 관련 환경 찾기는 자체 연결 조회 | F01/F02 목적·역할·작업·버전, 공용 영향 범위 수집 |
| asset | catalog 허용 표본 조회 | F02/F10 개체와 구독·가격, 보관 |
| catalog | 자체 표본 및 근거 | F03 탐색과 버전별 조건 |
| analysis | 전달받은 기준·후보·근거·결제 일정만 사용 | F05~07 compatibility → 판정 결과를 fulfillment 입력으로 전달, cost는 독립 계산 |
| lifecycle | 전달받은 전후 스냅샷·사건·관측 | F08/F09 이력과 정정, 외부 변경은 changeplan이 조정 |
| common | 업무 모듈 의존 없음 | 공통 형식과 오류 변환 |

외부 모듈은 공개 서비스와 값 DTO로만 연결한다. 공용 자산 변경 시 버전 벡터 차이를 읽기·적용 시 판정해 asset에서 계획으로 역호출할 필요가 없다. 순환 허용과 @Lazy 우회를 금지한다.

frontend/src/app(App.jsx, router, providers, styles) → pages(Home, Explore, Environment, Asset, ChangePlan, Lifecycle 각각 Page) → features(위 업무명별 index.js) → shared(api, components, hooks, utilities, constants, styles). 페이지가 여러 공개 진입점을 조합한다. 기능별 api는 shared/api의 Fetch 오류·취소 처리를 사용한다. 입력 초안은 React 지역, 페이지 간 선택·작업 ID만 Zustand, 검색·필터는 URL에 둔다. 서버 응답은 기능별 단일 원본을 유지하고 현재 버전과 가상 변경을 별도 식별한다. 로딩·빈 결과·오류·재시도·중복 제출 차단을 해당 기능에서 처리한다.

## 08 실행 방향

app/main → pages/Library → features/Forms → features/library → features/libraryApi → shared/api. 양식 초안은 컴포넌트가 소유한다. Zustand는 두 화면이 공유하는 조회 결과와 busy·ready·error를 보관하고 refresh와 save로 화면 갱신을 조정한다. libraryApi가 커서 조회 조합, 수정 기준과 요청 키 수명을 맡는다. shared/api는 전송·HTTP 오류 상태와 페이지 순회만 처리한다. 서버 환경 모듈은 자산의 공개 AssetService.get만 호출한다. common은 역호출이 없다. frontend/tests/boundaries.test.js가 소스 import 방향과 화면 순환을 검사한다.
