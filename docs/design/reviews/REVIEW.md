# Withly · Phase 06.5 비교 검토

시안 이름을 누르거나 탐색기에서 각 index.html을 Chrome으로 연다. 압축본은 전체를 먼저 풀고 src 폴더를 같은 위치에 둔다. 예시 값과 조작 결과는 해당 탭에서만 유지되며 새로고침으로 초기화된다. 캡처와 녹화는 [조작 시험](../../../prototypes/phase-06.5/check.cjs)으로 만들었다.

시안 실행 | 데스크톱 1440×900 | 모바일 390×844
---|---|---
| [01 생활 공간에서 구독 검토](../../../prototypes/phase-06.5/concept-01/index.html) | [첫 화면](concept-01-desktop.png) · [조작 후](concept-01-desktop-action.png) · [영상](concept-01-desktop.webm) | [첫 화면](concept-01-mobile.png) · [조작 후](concept-01-mobile-action.png) · [영상](concept-01-mobile.webm) |
| [02 활동별 보유품 연결](../../../prototypes/phase-06.5/concept-02/index.html) | [첫 화면](concept-02-desktop.png) · [조작 후](concept-02-desktop-action.png) · [영상](concept-02-desktop.webm) | [첫 화면](concept-02-mobile.png) · [조작 후](concept-02-mobile-action.png) · [영상](concept-02-mobile.webm) |
| [03 문서 도구 전환비 비교](../../../prototypes/phase-06.5/concept-03/index.html) | [첫 화면](concept-03-desktop.png) · [조작 후](concept-03-desktop-action.png) · [영상](concept-03-desktop.webm) | [첫 화면](concept-03-mobile.png) · [조작 후](concept-03-mobile-action.png) · [영상](concept-03-mobile.webm) |

## 01 · 생활 공간에서 구독 검토

[공간 원본](../references/beyond.jpg) → [Withly](concept-01-desktop.png) · [세로 원본](../references/beyond-mobile.jpg) → [세로 구현](concept-01-mobile.png)

- S2의 전면 장면, 중앙을 사이에 둔 제목과 하단 설명을 생활 공간, 도구 기호와 갱신 질문으로 구성했다. 세로 화면에서 두 구절 사이에 음표·카메라·책 아이콘이 들어간다. 사진과 원본 로고 대신 새로 생성한 픽셀 삽화 세 장을 사용했다. 스크롤 중 다음 장면이 흐려지는 효과는 방향 버튼과 단계 전환으로 바꿔 임의로 비교 대상이 변하는 일을 줄였다.
- R3의 한 대상에서 상세로 이동하는 경로를 ‘전자책 이용권 비교하기’에 연결했다. [원본 이동](../references/r3-settled.jpg)과 [비교창](concept-01-desktop-action.png)을 대조한다. M1의 [닫힘 중첩](../references/m1-during.jpg)은 대화상자가 아래 행동 위치로 접히는 단계 애니메이션에 적용했다. 모바일에서도 닫으면 같은 공간이다.
- 월 7,500원과 4,500원을 6회 비교하면 18,000원 차이가 난다. 메모 내보내기는 미확인이다. 보류 → 내 결정 → 돌아가기 → 음악·사진 → 독서 의자에서 보류 결정을 다시 읽는다. 가격을 확인하고 도입을 보류할 수 있다. 조건을 채우는 실제 검증과 외부 전환은 후속이다.

## 02 · 활동별 보유품 연결

[시연 원본](../references/gum.jpg)과 [사물 탐색 원본](../references/lost.jpg) → [Withly](concept-02-desktop.png) · [좁은 화면](../references/gum-small.jpg) → [세로 구현](concept-02-mobile.png)

- G1의 상단 관리 동작 → 왼쪽 질문 → 가로 시연 → 지표 순서로 내 도구를 찾는다. S3의 사물과 짧은 메타데이터는 분류 선택 후 자산별 사용처·가격으로 옮겼다. 모바일은 전체 그림과 줄바꿈 가능한 이름으로 진입하고 활동을 고르면 두 열로 재배열한다. 실제 사용 내역과 자산 버튼을 구별하기 위해 자동 시연은 선택 시에만 바뀐다. 5종 물건은 생성한 픽셀 아트이며 구독은 별도 기호로 읽는다.
- [R2 원본 선택](../references/r2-settled.jpg) → [활동별 연결](concept-02-desktop-action.png). 활동을 바꾸면 표시 대상과 합계가 같이 바뀐다. 전체 선택으로 범위를 회복한다. [M2 선택선](../references/m2-during.jpg)은 현재 선택 아래 이동과 내용 교체로 반영했다. 화면 폭을 넘는 필터는 선택 위치까지 이동한다.
- 사진 편집 → 헤드폰 → 디지털 독서에 연결 → 전체 → 환경 만들기 → 생활 기록 → 기존 자산 연결을 실행한다. 중복 연결은 버튼이 막고 공용 구독을 영상 제작에 연결하면 해당 환경은 월 18,000원, 전체는 월 24,500원이다. 같은 구독을 한 번만 합산한다. 빈 환경도 다음 행동을 제공한다. 실물 수량 변경과 공유 링크 해제는 이 시안에서 시험하지 않았다.

## 03 · 문서 도구 전환비 비교

[기호 띠와 큰 수치 위계](../references/griffin.jpg) 및 [설명 탐색](../references/iaf-wide.jpg) → [Withly](concept-03-desktop.png) · [메뉴 이동](../references/iaf-menu.jpg) → [좁은 화면](concept-03-mobile.png)

- G2의 비대칭 제목과 어두운 가로 기호 띠를 읽을 수 있는 금액과 두 지출 막대로 옮겼다. 100칸은 현재 지출 대비 변화율을 나타낸다. S1의 표식과 오른쪽 설명 구조는 판단 근거의 제목과 펼침 본문에 대응한다. 좁은 폭에서 근거가 금액 아래로 내려간다. 원본의 장식 기호는 비용에 종속시키고 상시 배경 움직임을 줄였다.
- [R1 탐색 열기](../references/r1-after.jpg) → [대안 선택과 비교](concept-03-desktop-action.png). 현재 상태를 유지한 채 대안을 열고 같은 위치에서 비용을 확인한다. [M3의 스위치 전환](../references/m3-during.jpg)을 전환비 가정에 적용했다. 손잡이·색·텍스트·막대가 함께 바뀐다. 전환비가 없는 대안은 스위치를 비활성화한다.
- 전환비 포함 시 유지 120,000원, 전환 30,000원, 차이 90,000원이다. 전환비 제외는 가정임을 명시한다. 기본 요금제의 공동 편집 미충족을 펼쳐 보류 이유를 남기고 연간 이용권의 30,000원 추가 지출을 확인한 뒤 기존 판단을 다시 연다. 비교와 실제 적용은 분리했다.

## 공통 판정

글꼴과 색을 제거해도 01은 장면 순환과 하단 비교, 02는 사용처로 좁히고 기존 자산을 재연결하는 과정, 03은 금액을 먼저 읽고 조건·근거를 바꾸는 과정으로 구별된다. 화면 간 HTML, CSS, 동작 코드를 독립적으로 작성했다. 픽셀 도트와 형상은 도구·활동·비용 상태를 나타낸다. 주요 조건과 금액은 문장과 숫자로 읽힌다. [제작 전 기록](../references/REFERENCE-MAP.md)과 [검수표](../../reports/Phase-06.5.md)를 함께 검토한다.


[캡처와 녹화를 한 화면에서 비교](index.html)

## 현재 기준 · Phase 06.5 종료와 07 진입 승인

숲이 보이는 독서 공간과 ‘책을 읽는 시간’을 유지하는 01 레트로 픽셀 방향이 승인되어 Phase 06.5를 종료하고 Phase 07 통합 프로토타입 제작과 검증에 진입한다. 출시 디자인은 향후 사용자 요청에 따라 수정한다. 02의 자산 재사용과 03의 조건 비교 동작만 검토한다. 06~06.4는 계속 제외한다. 비공개 GitHub main의 인계 기준은 52b97f9다. React·Spring Boot 정식 앱, REST 실행과 MySQL 연동은 아직 없으며 실기기와 실사용자 검증은 남았다. 기존 기록과 충돌할 때 이 승인 내역을 우선한다.
