# 개발 스택, Git, 컨벤션, 스킬

Align은 개인용 웹이며, 단일 백엔드 애플리케이션과 Ecme 기반 프런트로 시작한다. 제품 동작은 [목업 설계](prototype-design.md)에 기록한다.

## 서버 스택

서버 초기 구성은 `D:\Java\finalcall`에서 확인한 아래 설정을 기준으로 잡았다. 실제 의존성과 버전은 [백엔드 Gradle 설정](../../backend/build.gradle)과 [Gradle Wrapper](../../gradle/wrapper/gradle-wrapper.properties)에 기록한다.

| 항목 | Finalcall에서 확인한 기준 |
| --- | --- |
| 언어와 프레임워크 | Java 21, Spring Boot 3.5.16. `backend/build.gradle` |
| 빌드 | Gradle Wrapper 8.14.5. `gradle/wrapper/gradle-wrapper.properties` |
| 데이터 접근 | Spring Data JPA, QueryDSL 5.1.0 Jakarta. `backend/build.gradle` |
| DB와 마이그레이션 참고 | MySQL 8.0, Flyway. `backend/docker-compose.local.yml`, `backend/build.gradle` |
| 레이어 참고 | 기능별로 `controller`, `dto`, `service`, `repository`, `entity`를 두는 `backend/src/main/java/com/finalcall/domain/memo/`. |

Align은 JPA와 QueryDSL을 사용한다. Redis는 기능 요구가 생기고 도입 효과를 확인한 뒤 추가한다. 실제 저장 환경, 기기 간 동기화, 로그인 및 배포는 제품 요구에 맞춰 결정한다.

## 프런트 스택

- Ecme TypeScript `starter`의 `package.json`과 `package-lock.json`에서 React 19, TypeScript, Vite, Tailwind CSS, npm 구성을 확인했다. 앱은 작업 폴더의 `frontend/` 복사본에서 구성한다.
- [프런트 패키지 설정](../../frontend/package.json)은 원본의 잠금 파일과 함께 복사했다. 프런트가 사용하는 환경 변수는 [로컬 실행](#로컬-실행)의 관리 기준을 따른다.
- 화면과 조작은 템플릿 레이아웃, 컴포넌트, 스타일을 기준으로 한다. 연동 시 서버 계약과 충돌하는 프런트 설정이나 도구는 필요한 범위에서 조정한다.
- 클릭형 목업은 예시 데이터와 화면 상태로 시작한다. 실제 컴포넌트를 검토한 뒤 화면 영역, 컴포넌트 경로, 사용할 옵션과 상태를 [목업 설계](prototype-design.md)에 기록한다.

## 로컬 실행

| 대상 | 작업 폴더 루트에서 실행 |
| --- | --- |
| 프런트 설치 | `npm --prefix frontend ci` |
| 프런트 개발 서버 | `npm --prefix frontend run dev` |
| 프런트 빌드와 린트 | `npm --prefix frontend run build`, `npm --prefix frontend run lint` |
| 백엔드 빌드 | `.\gradlew.bat :backend:build` |
| 백엔드 개발 서버 | `.\gradlew.bat :backend:bootRun` |

로컬 실행에 쓰는 환경 변수 값은 `.env`에 보관한다. [Git 제외 설정](../../.gitignore)은 `.env`와 `.env.*`를 제외하고 `.env.example`은 예외로 둔다.

백엔드 실행 전에 개발용 MySQL에 `align` 데이터베이스와 전용 계정을 만든다. `ALIGN_DB_PASSWORD`는 IDE 실행 구성에 환경 변수로 등록한다. 명령줄에서 실행할 때는 실행 셸의 환경 변수로 설정한다. [백엔드 설정](../../backend/src/main/resources/application.yml)의 기본 접속 주소는 `jdbc:mysql://127.0.0.1:3306/align`, 계정은 `align`이다. 주소나 계정이 다르면 `ALIGN_DB_URL`과 `ALIGN_DB_USER`도 같은 방식으로 설정한다. 서버가 뜨면 기본 포트 8080에서 `/actuator/health`를 확인할 수 있다.

## 첫 Git 반영

첫 반영에는 개발 규칙, 기획 문서, 프로젝트 스킬을 함께 담는다. Ecme 기반 프런트 소스를 원격에 포함할 범위는 템플릿 라이선스를 확인한 뒤 정한다. 작업 순서와 메시지 형식은 [Git 워크플로](../../.agents/skills/align-git-workflow/SKILL.md)를 따른다.

## 작업 컨벤션

- `일정`, `반복 루틴`, `할 일`, `시간 미정`을 일관되게 사용한다. 반복 규칙과 특정 날짜의 발생분을 구분한다.
- 목업 예시는 한국 시간과 24시간제를 사용한다. 자정 이후의 실제 일정 날짜와 화면에서 묶어 보는 하루를 구분한다.
- [AGENTS.md](../../AGENTS.md)에서 Git 메시지와 작업 순서, 문서 작성, 서브에이전트 운용, 레이어 구현에 적용할 스킬을 확인한다.
