# Phase 08 · 실행 기록

## 최종 원격 검증 · 종료

[31b9f1f](https://github.com/junyeong2107/Withly/commit/31b9f1f5ea77c382b57a956182a595dea839916b) · [실행 52327114410](https://github.com/junyeong2107/Withly/actions/runs/52327114410) 성공. 4개 보완 커밋과 19개 파일 대조 완료. MySQL 8.4.10에서 V1 최초 1건 및 재시작 0건, Flyway 검증 버전 경고 2→0회, 서버 시험 7개·Node 4개·브라우저 8작업과 공유 원본·잔여 연결 보존·UTF-8 108개 통과. MySQL 초기화 경고는 잔여 사항이다. 사용자 승인에 따라 Phase 08 종료, [09.1](Phase-09.1.md) 진입.

## 08 보완 당시 기록 · 최종 푸시 전

GitHub main [c974a2a](https://github.com/junyeong2107/Withly/commit/31b9f1f5ea77c382b57a956182a595dea839916b)의 [Phase 08 integration](https://github.com/junyeong2107/Withly/actions/runs/52319521311)은 push 이벤트에서 2분 27초 만에 성공했다. MySQL 초기화, Gradle 시험·패키징, Node 검사 3개, Vite 빌드, Chromium 재기동·공유·분리, UTF-8 106개가 통과했다. 당시 JVM 두 번의 시작에서 MySQL 8.4가 검증 상한 8.1보다 높다는 Flyway 경고가 있었다. 아래 과거의 원격 미검증 표기는 푸시 전 상태다. 이후 로컬 보완분의 원격 CI는 미실행이다. MySQL 컨테이너의 초기화 중 빈 암호·자체 서명 인증서·PID 경로 경고는 별도 항목으로 남는다.

### 재현과 조치

- 1a2bed4 · [Boot 4.0.10 BOM](https://repo.maven.apache.org/maven2/org/springframework/boot/spring-boot-dependencies/4.0.10/spring-boot-dependencies-4.0.10.pom)은 Flyway 11.14.1을 관리한다. 4.0.11의 BOM도 동일했다. [기술 근거](../development/Technology-Stack.md)에 따라 MySQL과 Boot를 유지하고 Flyway core·mysql 두 항목만 바꿨다.
- 70cd930 · 서로 다른 목적과 키를 부여한 HTTP 요청 여섯 개를 장벽에서 동시에 시작했다. 수정 전 201 한 건과 500 다섯 건, 저장은 한 행이었다. 환경 생성에서 사전 조회와 INSERT 사이의 경합을 없애고 저장 시점에 유일 제약을 확정한다. MySQL 1062만 409 INVALID_STATE로 변환한다. 수정 후 201 한 건, 409 다섯 건과 한 행을 단언했다. 이미 사용한 이름의 순차 재등록도 409다.
- 다른 작업 공간의 환경과 실제 연결을 구성해 직접 조회, 목록 커서, 연결 추가와 해제에 모두 404를 확인했다. 외부 이름과 역할이 노출되지 않고 기존 역할과 revision 0이 보존됐다. 서버는 고정 개인 공간으로 실행한다. 인증과 사용자 전환 시험은 별도다.
- 7a325af · 실제 서버가 201을 반환한 직후 Playwright에서 응답만 끊고 다른 자산을 등록한 뒤 최초 양식을 다시 제출했다. 원래 구현에서는 최초 자산이 두 행이었다. 보완 후 첫 요청과 세 번째 요청 키가 일치하고 최초 자산 한 행만 남았다. [모듈 경계](../architecture/Dependency-Map.md)와 [재시도 범위](../api/API-Conventions.md)를 따른다. 페이지 메모리가 사라지면 재제출 전 목록 확인이 필요하다.
- [실행 계약](../api/openapi.yaml) · 8개 작업의 실제 요청 메서드·경로·쿼리·본문·키·If-Match와 응답 상태·JSON·ETag·Next-Cursor·X-Request-Id·204 빈 본문을 확인했다. 비정상 축약 UUID 커서는 400으로 통일했다. 등록·생성의 불필요한 404를 제거하고 작업별 오류 응답 참조를 보완했다. 24개 예정 작업은 보존했다.

### 최종 로컬 증거

- [서버 시험](../../backend/src/test/java/com/withly/SharedAssetTest.java) 7개 통과. 손상된 시험용 응답 기록을 읽을 때 500 SAVE_FAILED와 추적 UUID, 자산 추가 0건을 확인하고 해당 시험 기록만 정리했다. 동시 연결·롤백·공유 해제도 통과했다. 응답 코드와 출력 자료는 실제 HTTP 서버에서 확인했다.
- [브라우저·HTTP 시험](../../tests/e2e/phase08.cjs) 1798471383128 · 새 MySQL 8.4.10 스키마에 V1 한 건 적용, JVM 재시작 후 추가 적용 0건, 검증 버전 경고 0회. 빈 결과·통신 장애·저장 후 유실·다른 양식 제출·재시도·재시작·두 환경의 역할 복원·한쪽 분리와 원본 보존을 확인했다. 400·404·409 및 키 길이 80/81, 역할 길이 80/81, 페이지 크기 1/100/101과 커서 이동을 대조했다. 500은 자산 등록의 실패 예시를 서버에서 검증했다. 모든 작업별 500 강제 주입과 전체 OpenAPI 문법 인증은 미실행이다.
- Gradle test bootJar, 프론트엔드 Node 4개와 Vite 빌드 성공. 의존성 잠금 차이는 Flyway 두 개다. Maven 119개 OSV 일괄 조회 일치 0건, npm audit 0건. 이 검사는 알려진 공지 기준이다. 후속 검토는 승인된 원격 실행에서 경고 부재를 확인하는 것이다. Phase 09는 사용자 승인 대기다.

## 최초 구축 및 푸시 전 기록


## 07 종료

비공개 원격과 로컬 main은 시작 시 1027d2eb7839bd53f3da6beb6eff7510e46b736b였다. 기존 잠금 기반 시험에서 Chrome 159.0.8154.113의 desktop, mobile, keyboard에서 T01·06·08, T02, T03·04·05·10, T09가 각각 통과했다. 결제일과 구간·월말, 두 번째 교체 대상, 공유 구독 및 소유 범위 추가 단언도 통과했다. [시험](../../prototypes/phase-07/check.cjs) · [승인 흐름](../design/user-flows/Phase-07.md) · [세부 기준](../design/design-system/Phase-07.md). 검수 중 재생성된 캡처 세 장을 원래 바이트로 돌려 작업 트리가 깨끗함을 확인했다. 06.5 원본 변경 없음. UTF-8 작업 폴더와 인덱스 각각 62개 통과. 다음은 환경과 모듈 경계 확정이다.

08.1~2 · 직전 ccd2dc5. Java 21.0.9, Gradle 8.14.3, Node 24.15.0, npm 11.12.1, Git 2.53.0. 로컬에서 MySQL 프로그램과 서비스를 찾지 못해 공식 8.4.10 LTS Windows ZIP을 프로젝트 .tmp 아래에서만 풀었다. 공급자 MD5 150f12262df6ac88d43862a0e683eb81 대조 후 mysqld 버전 확인. 다음은 계약 대조와 모듈 구현이다.

08.3~5 · Gradle Wrapper와 bootJar, Flyway V1 최초 적용 및 실제 개발 DB 두 목록 200 확인. Controller → Service → 같은 모듈 Repository로 호출한다. EnvironmentService가 AssetService.get을 사용한다. Receipts.once와 환경 행 잠금으로 재시도와 변경을 제어한다. 테스트 DB에서 잘못된 JSON과 목록 조건의 예외 매핑을 보완했다. 다음은 React 연동이다.

08.6 · 73ab746 이후 Vite 빌드 통과. 기존 scene2와 승인 토큰을 독립 번들에 넣었다. 08.7은 두 환경의 역할 보존과 연결 해제를 브라우저에서 확인한다.

08.7 · Chrome 1798467989340 실행에서 네트워크 요청 차단 후 재조회, Enter 등록, 두 환경에 독립 역할 지정, JVM과 Chrome을 모두 재기동한 뒤 390×844 모션 감소 화면에서 한 연결만 해제했다. 남은 역할과 원본 조회 성공. 다음은 잠금 재현과 복원이다.

08.8 · d099383 이후 JUnit 통합 시험 5개 재통과. 초기 잠금 99개 중 보안 공지가 있는 8개 좌표를 확인했다. 중간 패치 후 Spring 공지 7건이 남아 Boot 4로 변경했다. 별도 withly_restore_1798468069056 복원 결과 7개 표 전체 행이 원본과 일치했다. 다음은 빈 폴더 재현이다.

## 08.8 재현 결과 및 검토 지점

- [계약](../api/openapi.yaml) · 24경로 32작업의 기존 스키마 26개와 신규 등록 전용 2개를 분리했다. [브라우저 시험](../../tests/e2e/phase08.cjs)은 성공 상태와 필수 응답 필드·자료형을 x-phase 08의 8개 작업에 대조한다. 두 개별 조회는 직접 HTTP, 나머지는 브라우저에서 호출한다. 오류 응답과 중복·오래된 수정 기준은 [서버 시험](../../backend/src/test/java/com/withly/SharedAssetTest.java)이 확인한다. 전체 OpenAPI 키워드 자동 검증은 별도다.
- [실제 경로](../architecture/Dependency-Map.md) · React에서 register와 create로 생성하고 link로 연결한다. membership은 원본 ID와 역할을 보관한다. detach는 선택한 관계만 제거한다. 같은 요청 키·입력은 응답을 재사용하고 입력이 다르면 409다. 작업 기준은 환경별 revision이다. 서버가 고정한 local 워크스페이스를 사용한다.
- cae266f를 git archive로 빈 폴더에 풀어 npm ci, 3개 Node 검사, Vite 빌드, Wrapper clean test bootJar 및 Chrome 재시작 흐름 1798468593288 성공. 기존 도구 캐시와 전용 MySQL 인스턴스는 재사용했다. 별도 빈 스키마 withly_e2e_e99349d4 시험 1798468709843에서 V1 최초 적용과 재실행, 네트워크 실패, 재시도 중 표시, 빈 목록, 등록·재사용·부분 해제 및 8작업 응답 검사 통과. API 응답을 가공하지 않고 첫 목록 요청만 차단했다. 프로덕션 빌드는 성공했고 브라우저 시험은 Vite 개발 서버를 사용했다.
- 서버 5개 통합 시험은 한글·이모지, 실패 입력과 키 충돌, 없는 ID, 범위 밖 접근과 복합 FK 위반, 두 동시 요청에서 키 일치·불일치, 강제 예외 후 연결·기준·영수증 롤백과 재시도를 포함한다. 7표 덤프는 최초 대표 흐름 직후 원본과 대비했다. 스키마 변경은 V1 한 개다.
- npm audit 0건. [OSV 일괄 조회](https://google.github.io/osv.dev/post-v1-querybatch/)에 Gradle 잠금의 Maven 이름·버전 119개를 조회해 일치 공지 0건. 빌드 플러그인과 OS까지 포함한 전수 보증은 범위 밖이다. 정적 import·공개 호출 점검과 실제 Spring 컨텍스트 실행을 병행했다. 두 목록의 커서 순회는 shared/api, 양식 제출은 Entry, 요청 재전송은 Receipts로 통합했다. 서비스별 조회와 DTO 변환은 목적과 연결 자료의 차이로 분리했다. 동일 함수 전체 자동 탐지와 런타임 모든 동적 호출의 비순환성은 미검증이다.
- 07의 승인 배경·문구와 명세를 인계했다. 정식 앱은 기존 프로토타입 파일을 로드하지 않는다. 예정 동작은 비활성으로 구분한다. 비용·분석·계획·이력·생애주기 및 나머지 24작업은 대기 상태다. 회원 인증, 실기기, 실사용자, 서비스 전체 성능, 원격 Actions는 미검증이다. 로컬 검토 지점은 이 보고서와 [실행 절차](../../README.md)다. 09는 별도 승인 대기다.
