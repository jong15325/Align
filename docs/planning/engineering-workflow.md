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

Align은 JPA와 QueryDSL을 사용한다. 로컬 개발에는 Compose의 MySQL을 사용한다. Spring Security로 로그인 세션과 CSRF 검증을 처리하고 비밀번호는 BCrypt 해시로 저장한다. Redis는 기능 요구가 생기고 도입 효과를 확인한 뒤 추가한다. [첫 일정 저장과 조회](schedule-data-design.md), [인증 API](implementation-design.md#인증)

## 프런트 스택

- Ecme TypeScript `starter`의 `package.json`과 `package-lock.json`에서 React 19, TypeScript, Vite, Tailwind CSS, npm 구성을 확인했다. 앱은 작업 폴더의 `frontend/` 복사본에서 구성한다.
- [프런트 패키지 설정](../../frontend/package.json)은 원본의 잠금 파일과 함께 복사했다. 프런트가 사용하는 환경 변수는 [로컬 실행](#로컬-실행)의 관리 기준을 따른다.
- 화면과 조작은 템플릿 레이아웃, 컴포넌트, 스타일을 기준으로 한다. 연동 시 서버 계약과 충돌하는 프런트 설정이나 도구는 필요한 범위에서 조정한다.
- 클릭형 목업은 예시 데이터와 화면 상태로 시작한다. 실제 컴포넌트를 검토한 뒤 화면 영역, 컴포넌트 경로, 사용할 옵션과 상태를 [목업 설계](prototype-design.md)에 기록한다.

## 로컬 실행

| 대상 | 작업 폴더 루트에서 실행 |
| --- | --- |
| 로컬 MySQL 시작 및 준비 대기 | `docker compose up -d --wait mysql` |
| 프런트 설치 | `npm --prefix frontend ci` |
| 프런트 개발 서버 | `npm --prefix frontend run dev` |
| 프런트 빌드와 린트 | `npm --prefix frontend run build`, `npm --prefix frontend run lint` |
| 백엔드 빌드 | `.\gradlew.bat :backend:build` |
| 백엔드 개발 서버 | `.\gradlew.bat :backend:bootRun` |

프로젝트 루트의 [.env.example](../../.env.example)을 `.env`로 복사해 `ALIGN_DB_PASSWORD`와 `ALIGN_DB_ROOT_PASSWORD`의 로컬 비밀번호를 채운다. [Git 제외 설정](../../.gitignore)은 `.env`와 `.env.*`를 제외하고 `.env.example`은 예외로 둔다.

[Compose 설정](../../compose.yaml)은 `align` 프로젝트의 MySQL 8.0을 `127.0.0.1:13308`에 노출하고, 새 데이터 볼륨을 처음 초기화할 때 `align` 데이터베이스와 `align` 전용 계정을 만든다. DB 포트를 바꾸면 `.env`의 `ALIGN_DB_PORT`와 `ALIGN_DB_URL`을 함께 맞춘다. 위 명령은 `align`의 `mysql` 서비스만 올린다.

IDE에서 백엔드를 띄울 때 실행 구성의 환경 변수 파일로 프로젝트 루트 `.env`를 지정한다. 명령줄의 `bootRun`에는 같은 DB 접속 환경 변수가 실행 프로세스에 제공되어야 한다. 기본 JDBC 주소는 `jdbc:mysql://127.0.0.1:13308/align`이다. 백엔드가 뜨면 `http://127.0.0.1:8082/actuator/health`를 확인할 수 있다. 프런트 개발 서버는 `/api` 요청을 `http://127.0.0.1:8082`로 전달한다. [백엔드 설정](../../backend/src/main/resources/application.yml), [Vite 설정](../../frontend/vite.config.ts)

### 기존 데이터를 회원 계정으로 이전

1. 이전 버전의 백엔드를 종료한다. 빈 DB에서는 기존 소유자 변수 없이 새 백엔드를 시작하면 된다.
2. 데이터가 있는 DB는 기존 데이터 전체를 받을 회원의 아이디, 이름, 비밀번호를 정한다. 백엔드 IDE 실행 구성 또는 Git이 제외하는 로컬 `.env`에 `ALIGN_LEGACY_OWNER_LOGIN_ID`, `ALIGN_LEGACY_OWNER_NAME`, `ALIGN_LEGACY_OWNER_PASSWORD`를 등록하고 백엔드 프로세스에 전달한다. 입력 형식은 [회원가입과 로그인](prototype-design.md#회원가입과-로그인)을 따른다.
3. 새 백엔드를 시작한다. 기존 데이터가 있고 소유자 값이 없거나 유효하지 않으면 스키마를 변경하기 전에 시작이 중단된다. Flyway 이행이 끝나면 지정한 계정으로 로그인해 기존 데이터를 확인하고 실행 환경에서 소유자 변수 세 개를 제거한다. [회원 소유권 이행](implementation-design.md#회원-소유권-이행)

HTTPS로 배포할 때는 백엔드 환경에 `ALIGN_SESSION_COOKIE_SECURE=true`를 지정해 보안 세션 쿠키를 사용한다. [백엔드 설정](../../backend/src/main/resources/application.yml)

## Docker 배포

[기본 Compose](../../compose.yaml)에 [배포 Compose](../../compose.deploy.yaml)를 함께 적용한다. 앱의 호스트 접속점은 프런트이며 기본 주소는 `http://127.0.0.1:18482`다. [Nginx](../../frontend/nginx.conf)가 같은 주소의 `/api`를 내부 `backend:8082`로 전달한다.

- 배포에 사용할 `align` 프로젝트의 MySQL이 정상인지 확인한다. 기본 배포 대상은 MySQL의 `align_deploy` 스키마와 해당 스키마에 접근할 수 있는 `align_deploy` 계정이다. 기존 데이터를 옮길 때는 스키마, 데이터, Flyway 이력을 함께 옮긴다.
- 배포 호스트에 외부 Docker 네트워크 `public-edge`가 있어야 한다. 프런트가 이 네트워크에서 `align-frontend` 별칭을 사용한다.
- 기존 MySQL에 쓰던 `.env` 경로를 지정하고, 배포 작업 폴더의 `.env.deploy`에 배포 변수 값을 설정한다. 두 파일은 Git에서 제외한다.

| 배포 환경 변수 | 용도 |
| --- | --- |
| `ALIGN_DEPLOY_DB_URL`, `ALIGN_DEPLOY_DB_USER` | 배포 DB 접속 정보. 기본값은 `jdbc:mysql://mysql:3306/align_deploy`와 `align_deploy` |
| `ALIGN_DEPLOY_DB_PASSWORD` | 배포 DB 계정의 비밀번호. 필수 |
| `ALIGN_DEPLOY_HTTP_PORT` | 프런트의 호스트 포트. 기본값은 `18482` |
| `ALIGN_SESSION_COOKIE_SECURE` | HTTPS로 공개하면 `true`. 로컬 HTTP 기본값은 `false` |

기존 배포를 업데이트할 때는 배포 DB 덤프를 저장소 밖에 보관하고 파일 크기와 체크섬을 확인한다. 롤백에 사용할 현재 백엔드·프런트 이미지 ID도 기록한다. 이미지를 되돌릴 때는 새 스키마와 이전 백엔드의 호환성을 먼저 확인한다.

배포 작업 폴더 루트에서 `$alignMySqlEnv`를 실제 환경 파일의 경로로 바꾸고 실행한다.

```powershell
$alignMySqlEnv = 'C:/Projects/Align/.env'
$alignDeploy = @('-p', 'align', '--env-file', $alignMySqlEnv, '--env-file', '.env.deploy', '-f', 'compose.yaml', '-f', 'compose.deploy.yaml')
docker compose @alignDeploy config --quiet
docker compose @alignDeploy build backend frontend
```

실행 중인 MySQL과 공용 터널을 유지하면서 앱만 교체한다. 백엔드가 정상 상태가 된 뒤 프런트를 기동한다. 기존 데이터의 회원 소유권 이행이 필요하면 일반 기동 전에 [배포 DB 소유권 이행](#배포-db-소유권-이행)을 진행한다.

```powershell
docker compose @alignDeploy up -d --no-deps --wait backend
docker compose @alignDeploy up -d --no-deps --wait frontend
docker compose @alignDeploy ps mysql backend frontend
```

프런트 주소에서 `/api/auth/csrf`가 HTTP `200`을 반환하는지 확인하고 로그인한다. DB 이행이 있는 배포에서는 Flyway 적용 결과와 기존 일정·반복 루틴·할 일도 확인한다. HTTPS 배포는 외부 주소에서 로그인과 새로고침 후 세션 유지, `JSESSIONID`의 `Secure` 속성을 확인한다.

### 배포 DB 소유권 이행

회원 소유권 이행 전 데이터가 있는 DB에는 `.env.deploy`에 `ALIGN_LEGACY_OWNER_LOGIN_ID`와 `ALIGN_LEGACY_OWNER_NAME`을 임시로 지정한다. 기존 배포 백엔드를 중지하고 PowerShell 7.1 이상에서 비밀번호를 가린 입력으로 받아 일회성 백엔드에 전달한다. [회원 소유권 이행](implementation-design.md#회원-소유권-이행)

```powershell
docker compose @alignDeploy stop backend
if ($LASTEXITCODE -ne 0) { throw '배포 백엔드 중지 실패' }

try {
    $env:ALIGN_LEGACY_OWNER_PASSWORD = Read-Host -Prompt '기존 데이터 소유자 비밀번호' -MaskInput
    docker compose @alignDeploy run -d --rm --no-deps --name align-owner-bootstrap -e ALIGN_LEGACY_OWNER_PASSWORD backend
    if ($LASTEXITCODE -ne 0) { throw '소유권 이행 백엔드 기동 실패' }
} finally {
    Remove-Item Env:ALIGN_LEGACY_OWNER_PASSWORD -ErrorAction SilentlyContinue
}

docker logs -f align-owner-bootstrap
```

로그에서 Flyway 이행과 백엔드 기동 성공을 확인한다. `Ctrl+C`로 로그 보기를 닫고 `docker stop align-owner-bootstrap`으로 일회성 컨테이너를 중지한다. `.env.deploy`에서 임시 소유자 정보를 제거한 뒤 일반 기동 절차를 실행한다.

### Cloudflare HTTPS 연결

공용 터널을 `public-edge`에 연결하고 Align 공개 호스트의 원본 주소를 `http://align-frontend:8080`으로 지정한다. 로컬에서 관리하는 터널은 `http_status:404` 기본 규칙 앞에 Align 호스트 규칙을 추가한다. 공개 호스트의 DNS가 해당 터널을 가리키는지 확인한다. 터널 설정을 변경했다면 규칙을 검증하고 터널을 재시작한 뒤 기존 호스트와 Align에 다시 접속한다.

## 첫 Git 반영

첫 반영에는 개발 규칙, 기획 문서, 프로젝트 스킬을 함께 담는다. Ecme 기반 프런트 소스를 원격에 포함할 범위는 템플릿 라이선스를 확인한 뒤 정한다. 작업 순서와 메시지 형식은 [Git 워크플로](../../.agents/skills/align-git-workflow/SKILL.md)를 따른다.

## 작업 컨벤션

- `일정`, `반복 루틴`, `할 일`, `시간 미정`을 일관되게 사용한다. 반복 규칙과 특정 날짜의 발생분을 구분한다.
- 목업 예시는 한국 시간과 24시간제를 사용한다. 자정 이후의 실제 일정 날짜와 화면에서 묶어 보는 하루를 구분한다.
- [AGENTS.md](../../AGENTS.md)에서 Git 메시지와 작업 순서, 문서 작성, 서브에이전트 운용, 레이어 구현에 적용할 스킬을 확인한다.
