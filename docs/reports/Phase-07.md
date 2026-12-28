# Phase 07 · Withly 통합 프로토타입 검수

## 1. 수행 범위

중단 시점에 있던 index.html, package.json, src의 네 파일을 이어서 수정했다. [실행](../../prototypes/phase-07/index.html) · [사진과 조작 영상](../design/reviews/phase-07/index.html) · [따라 해 볼 흐름](../design/user-flows/Phase-07.md)

이 브라우저 탭에서만 동작한다. 가상 소유품과 사건은 새로고침하면 초기화된다. 예시 처리 실패 옵션은 로컬 상태를 손상시키지 않고 다시 시도하는 동작의 검토용이다. 검증 중 개인정보 입력과 외부 작업은 필요 없다.

- 시작 당시 main은 d7ae7d3였고 1394bd3과 함께 원격보다 두 커밋 앞섰다. 이전 커밋의 한글 복구와 방향 승인을 보존했다. 원격 기준은 52b97f9였다. 새 통합 시안은 미추적이었고 검사 실행 파일과 잠금 파일은 생성 전이었다.
- 이전 단계의 실행 숫자 대신 [이번 전용 시험](../../prototypes/phase-07/check.cjs)에서 기준값과 실패 후 상태를 새로 검증했다. 충돌 알림, 후보 검증, 공용 자산, 실제 변경 기록, 늦은 관측 및 사례 복제를 한 작업 공간에서 연결했다.

## 2. 근거와 변경 파일

[승인 기능 및 정책](../planning/Phase05-Features-and-Policies.md)의 T01~T10, [합격 조건](../development/Acceptance-Criteria.md), [명시된 세 출발점](../design/Information-Architecture.md)을 사용했다. [화면·시각 결정](../design/design-system/Phase-07.md)은 승인한 숲과 글자를 유지하고 지정 네 곳의 기존 원본 조작에 연결한다. 원본 06.5 파일은 보존한다.

[입구](../../prototypes/phase-07/index.html), [표현](../../prototypes/phase-07/src/theme.css), [화면](../../prototypes/phase-07/src/screens.js), [조작](../../prototypes/phase-07/src/app.js), [업무 규칙](../../prototypes/phase-07/src/model.js), [검수 의존성](../../prototypes/phase-07/package-lock.json)을 구분했다. 별도 구조 변경은 없다. 캡처 20장과 데스크톱·모바일 WebM을 docs/design/reviews/phase-07에 보관한다.

## 3. 구조와 의존성

- 화면은 로컬 src 스크립트와 기존 01 숲 파일을 읽는다. 환경마다 역할을 가진 연결이 있으며 원본 자산 한 개를 참조한다. 비교는 가상 복사본이다. 적용은 재검증한 변경과 이력을 메모리 복제본에서 완성한 후 바꾼다.
- Playwright는 검수 전용이다. 직접 의존성 한 개, playwright-core 동일 버전과 선택적 플랫폼 도구 fsevents가 잠금에 있다. Playwright 계열은 Apache-2.0, fsevents는 MIT다. Windows에서 선택 패키지는 실행 경로에 들지 않는다. 기존 Node·Chrome 환경을 이용한다. npm 설치 감사에서 알려진 취약점 0건이었다. 이후에도 잠금 버전·브라우저 호환과 감사 결과를 함께 확인한다.
- Windows에서 재실행할 때 아래 순서로 실행한다. 첫 명령은 프로젝트 루트 기준이다. Chrome이 기본이다. 다른 설치 채널을 사용하려면 check.cjs의 브라우저 환경 변수를 참조한다. 일반 실행은 캡처를, RECORD=1은 영상도 교체한다. 녹화기 설치는 로컬에 없는 경우만 수행한다.

~~~powershell
Set-Location prototypes/phase-07
npm.cmd ci --ignore-scripts
npm.cmd test
# 녹화가 필요할 때
npx.cmd --no-install playwright install ffmpeg
$env:RECORD='1'
npm.cmd test
Remove-Item Env:RECORD
~~~

## 4. 계약 및 저장 구조 검토

[기존 계약](../api/openapi.yaml) 24경로·32작업·26모델은 후보 상태다. [호출 경계](../architecture/Dependency-Map.md)와 [개념 관계](../database/ERD.md)를 기준으로 다음 차이를 확인했다. 아래는 다음 단계에서 계약과 대조할 입력이다. 이 단계의 통신은 로컬 파일만 이용한다.

화면과 확인한 전이 | 초안 작업 | 저장·오류 검토 지점
---|---|---
탐색 → 표본 상세 → 후보 | search, item, categories | 공개 허용 조건, 확인일, 자료 개정, 미확인 필드와 개인 입력 분리
내 자산 → 등록·보관·삭제 | assets, register, asset, editAsset, archive | 소유자와 개체 ID로 식별. 동일 모델 복수 보유, 참조 중 삭제와 보관 구분
목적 → 환경 → 역할 연결 | environments, create, environment, configure, link, detach | 환경·보유품별 실제 역할 입력. 소유자 교차 FK, 연결 중복과 요청 재시도 구분
기준 → 유지·보류·취소 | plans, plan, planDetail, revise, discard, decide | 보류 사유·다음 점검과 기준 버전, 종료 이유 보존. 항목 삭제와 판단 취소 분리
비교 → 당시 근거 | compare, compatibility, costs, fulfillment, assessment | 시작·종료 경계와 결제 회차, 원화 정밀도, 누락, 직접 연결만 평가. 공용 변경은 영향 환경별로 작업 재확인
적용 → 별도 실제 결과 | apply, record, observe, timeline, history, versions, version | 현재·이력·계획 종료 원자성, 중복 키와 본문 일치, 실제 결과 별도 추가. 서버가 소유 범위와 분석 버전을 재계산
공유 가상 사례 | F11 검토용 | 허용된 예시만 재구성. 공개용 API·회원·결제·외부 AI 실행은 후속 승인 범위

전체 작업 공간 버전은 충돌을 보수적으로 처리한다. 환경별 판본·참조한 공유 자산 판본·근거 판본을 기준으로 하는 정식 계약과 구별한다. 비교 근거의 보존과 계정 범위 검증은 브라우저 상태만으로 보증할 수 없다.

## 5. 실행 결과

[최종 시험 로그](phase-07-check.log.txt) · [Desktop](../design/reviews/phase-07/desktop.webm) · [Mobile](../design/reviews/phase-07/mobile.webm). Windows Chrome에서 1440×900 클릭, 390×844 터치 에뮬레이션, 320×740 모션 감소와 키보드 동작을 재생했다. 각 영상은 재생과 다섯 시점의 서로 다른 프레임을 확인했다.

명세 | 경로와 관찰 | 증거
---|---|---
T01 지원 조건 | 지원 종료 사건을 기록해도 기존 출력은 충족으로 남았다. 차기 OS는 프린터 드라이버 버전 누락으로 미확인이며 보류 후 지원표를 추가해 비교했다. | [모바일 드라이버](../design/reviews/phase-07/mobile-driver.png)
T02 공용품 | 두 환경에서 노트북과 월 1만 원 구독 재사용. 문서 앱 포함 월 3만 원. 동일 모델 별도 등록, 중복과 연결 중 삭제 거부, 연결 해제와 보관 해제 확인 | [전체 범위](../design/reviews/phase-07/desktop-shared.png)
T03 표본 | 제품·일반 앱·디지털 서비스·AI 자료 상세를 열고 결과 없음에서 직접 입력했다. 계획 후보와 보유품 수를 별도 대조했다. | [후보와 비교](../design/reviews/phase-07/desktop-cost.png)
T04 결정 | 근거가 빠진 후보는 적용 차단. 보류 이유와 다음 점검을 확인하고 재검증 후 취소했다. 취소 후 적용 경로가 사라지고 유지 결정에서도 실제 자산은 보존됐다. | [재현 절차](../design/user-flows/Phase-07.md)
T05 기간 | 월 2만 원 6회와 일회 전환비 3만 원을 동일 기간으로 계산해 절감 9만 원 확인. 월말, 윤년, 연간 갱신, 종료일 제외, 과거 지출, 금액 누락과 0원, 결제 회차 경계는 모델에서 별도 검증했다. | [결제 회차](../design/reviews/phase-07/mobile-schedule.png)
T06 사건과 이력 | 두 환경에 연결한 OS, 출력 도구·역할, 외부 변경 후 새 기준, 명시적 업데이트, 이전 버전·공용 환경 갱신·출력 성공을 확인했다. 직접 연결만 검토했다. | [이전과 이후](../design/reviews/phase-07/desktop-record.png)
T07 소유 범위 | 타인 소유의 자산 읽기·참조·다른 소유 환경 연결을 모델에서 거부했다. 시험 상태에 다른 소유자 이름과 금액을 넣고 자산·환경·이력의 표시 문자열에 노출되지 않는지 확인했다. 서버 보안은 미검증이다. | [단위와 화면 검사](../../prototypes/phase-07/check.cjs)
T08 충돌과 실패 | 외부 갱신 뒤 충돌 → 적용 버튼 부재 → 재검증 → 가상 예외 후 변경 전 OS와 사건 수 보존 → 재시도 적용 한 건 → 같은 요청 반복 한 건, 다른 사유 거부 | [충돌](../design/reviews/phase-07/mobile-conflict.png) · [재시도](../design/reviews/phase-07/desktop-retry.png)
T09 선택 AI | 미확인 요금은 부분 합계에 남겼다. 문서 앱을 월 3천 원 자막 도구로 교체하는 가정에서 6개월 1만 8천 원과 10만 2천 원 차이를 확인했다. 출력 보조 역할과 실제 결과를 분리했다. | [직접 등록 결과](../design/reviews/phase-07/mobile-ai.png)
T10 복제 | 공개 가상 문서 편집기의 설명과 후보를 받아 내 환경에서 교체할 대상을 지정했다. 원문 화면 동일성, 내 구성 보존과 복제 계획의 대상 ID를 대조했다. | [복제 직후](../design/reviews/phase-07/desktop-copy.png)

## 6. 접근성과 실패 보완

첫 화면과 비교 결과를 직접 대조했다. 창이 열린 상태에서 Tab·Shift+Tab과 Esc, 첫 포커스와 메뉴 순서, 현재 위치, 모션 감소 시 실제 애니메이션 수, 클릭 뒤 페이지 가로 넘침과 스크립트 오류를 검사했다. 좁은 폭의 버튼은 Enter로 활성화했고 폼 값은 자동 입력했다. 자동 실행 결과는 사용자 관찰 자료와 구별한다.

표본 상세에서 작성창이 연달아 닫히던 문제, 역할 변경이 사라지는 문제, 별도 실물 확인 체크가 빈 문자열로 전송되는 문제, 모션 감소 중 메뉴 밑줄이 움직이는 문제를 수정하고 전체 흐름을 재실행했다. 공용 OS를 AI 전환 대상으로 잘못 지정하던 테스트도 수정했다.

## 7. 지시 준수와 변경 관리

기존 인계와 시안 보존, 새 관문 순서, 설치된 Chrome 재사용, 프로젝트 잠금 파일, 직접·전이 모듈 분리, 가상 금액과 출처 구별을 확인했다. Playwright와 core는 검수 전용이다. 원격 브라우저·외부 AI·외부 배포를 사용하지 않았다. 이전 원격 도구 비용의 실제 청구 여부는 여전히 미확인이다. 이 작업은 로컬 커밋만 수행한다. 기존 비공개 저장소 main에 자동으로 전송하지 않는다.

## 8. 남은 검증

브라우저 상태는 단일 탭의 가상 작업 공간이다. 사용자 인증과 서버 리소스 접근, 실제 중복 전송·동시성·트랜잭션·저장 이후 복원, Spring·React·MySQL·Flyway와 HTTP 계약은 08~10의 별도 증거가 필요하다. 실기기, 화면 낭독기, 실사용자 V01~V05, 표본 재배포 허가와 실제 장비 실행 성능은 미검증이다. 공유는 공개 예시로 한정했다. T11·T12와 다단계 의존 분석은 후속 범위다.

## 9. 결론

Phase 07 로컬 프로토타입의 대표 및 실패 경로 검증을 통과했다. [흐름](../design/user-flows/Phase-07.md)과 [상세 화면 기준](../design/design-system/Phase-07.md)을 사용자에게 전달한다. 승인 확인 후 08에서 정식 앱을 구성하고 자산 등록→환경 생성→동일 자산 연결→조회와 예외를 실제 저장소에서 확인한다.
### 로컬 확인 지점

기존 두 커밋 위에 57ed96d(흐름), 39f6a22(회귀와 증거)를 쌓았다. 본문 및 진입 기록은 별도 보고 커밋이다. 추적 대상과 작업 폴더는 UTF-8 검사 스크립트의 두 모드로 확인한다.
