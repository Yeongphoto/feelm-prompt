# GitHub Releases 자동 업데이트

공개 저장소 `Yeongphoto/feelm-prompt`에서 MIT 라이선스 소스와 Windows 배포 파일을 함께 관리합니다. [공식 릴리즈](https://github.com/Yeongphoto/feelm-prompt/releases)

## 사용자 동작

- 1.6.015부터 Setup으로 설치한 Windows 앱은 소스 저장소의 릴리즈를 확인합니다. 1.6.014 이하의 설치판은 기존 배포 주소를 사용하므로 통합 저장소에 새 Setup이 게시되면 한 번 수동으로 설치합니다. [이전 릴리즈 아카이브](https://github.com/Yeongphoto/invide-teleprompter-releases/releases)
- 시작 10초 후 및 실행 중 4시간마다 설치한 앱에 맞는 새 릴리즈를 확인하고 다운로드합니다. 편집기 상단에서 수동 확인도 가능합니다.
- 다운로드 후 ‘재시작하여 업데이트’를 누릅니다. 출력창이 열렸거나 프로젝트가 미저장 상태면 적용을 보류하고 저장을 안내합니다. 작업 중 강제 재시작하거나 단순 종료 시 자동 설치하지 않습니다.
- 개발 실행·포터블 ZIP·웹은 자동 설치 대상이 아닙니다. 포터블은 새 ZIP으로 교체합니다. 인터넷이 없거나 공개 릴리즈가 없으면 편집·재생은 계속 작동합니다.

## 베타 개발과 테스트

| 구분 | 정식판 | 베타판 |
| --- | --- | --- |
| 브랜치 | `main` | `beta` |
| Windows 앱 | FEELM PROMPT | FEELM PROMPT BETA · 보라색 FP |
| 앱 ID | `com.invide.teleprompter` | `com.invide.teleprompter.beta` |
| 사용자 설정과 로컬 Take | `%APPDATA%\invide-teleprompter-hosting` | `%APPDATA%\feelm-prompt-beta` |
| GitHub 게시 | 정식 Latest · `latest.yml` | Pre-release · `beta.yml` |
| 표시 버전 예시 | `1.6.025` | `1.6.025-beta.1` |

두 앱은 같은 PC에 설치할 수 있습니다. 베타를 먼저 써 보려면 [릴리즈 목록](https://github.com/Yeongphoto/feelm-prompt/releases)에서 BETA Setup을 설치합니다. 베타가 올라오기 전에는 `beta` 브랜치에서 `npm ci` 후 `npm run desktop`으로 실행할 수 있습니다. `.prt` 파일에 직접 저장한 대본과 기록은 어느 앱에서나 보입니다. 테스트용 사본은 **다른 이름으로 저장**으로 만드세요.

### 베타 빌드와 게시

1. `beta`에서 같은 정식판 후보의 수정마다 마지막 베타 번호만 증가시킵니다. 예를 들어 내부 버전 `1.6.25-beta.2`를 설정하고 `npm run version:sync`를 실행하면 표시 버전은 `1.6.025-beta.2`가 됩니다. 사용자용 설명과 다섯 언어 번역, 변경 이력을 갱신합니다.
2. `npm test`, `npm run desktop:check`, `npm run build:desktop`으로 확인합니다. `node scripts/github-release.cjs --beta --verify`는 로컬 파일명·버전·설치 파일 체크섬을 검사하고 업로드 없이 종료합니다.
3. 커밋과 표시 버전 소스 태그(예시 `v1.6.025-beta.2`)를 푸시합니다. 푸시만으로는 자동 업데이트가 배포되지 않습니다.
4. **베타 릴리즈 지시를 받은 경우에만** `npm run release:beta`로 초안을 올립니다. 게시 승인 후 `npm run release:beta -- --publish`를 실행합니다. 같은 커밋에 내부 버전 태그(예시 `v1.6.25-beta.2`)를 사용합니다. Pre-release로 표시하고 Latest는 기존 정식판으로 유지합니다. 필수 파일은 BETA Setup, blockmap, Portable ZIP, `beta.yml`입니다.
5. 게시 후 이전 베타 설치판에서 다운로드 및 재시작을 시험하고 정식판이 기존 정식 업데이트만 받는지 확인합니다. 실사용 검증을 마치면 정식 반영 요청에 따라 검증한 변경을 `main`으로 옮깁니다. 베타 전용 버전과 README를 그대로 덮어쓰지 않습니다. 정식판 식별자와 데이터 경로, 설치 파일명, 업데이트 설정을 확인하고 다시 검증합니다. 정식 릴리즈와 Firebase 운영 배포는 각각 요청 시 진행합니다.

베타 설치판은 공개 GitHub 목록에서 현재 버전보다 높은 `vX.Y.Z-beta.N` 형식의 Pre-release만 비교합니다. 숫자가 가장 큰 버전의 `beta.yml`과 해당 BETA Setup을 확인하며 정식판으로 대체하지 않습니다. 목록을 읽지 못하면 다시 확인할 수 있습니다. 설치형만 자동 업데이트되며 기존 저장·출력 보호가 적용됩니다.

## 정식 릴리즈 준비 및 게시

GitHub 릴리즈는 사용자가 지시할 때만 업로드합니다. 초안 생성도 이 규칙에 포함됩니다. 수정마다 버전·로컬 빌드·소스 커밋·태그를 관리하되, 해당 작업 자체를 릴리즈 업로드 승인으로 해석하지 않습니다.

사용자용 변경 설명은 `public/update-notes.json`에서 관리합니다. 이번 버전의 요약과 사용자가 체감하는 변화 3~6개를 작성하고 표시 버전을 맞춥니다. 빌드 검사와 릴리즈 게시 명령에서 이를 확인합니다. 개발용 CHANGELOG는 별도로 유지하며 릴리즈 본문에 그대로 복사하지 않습니다. 1.6.003부터 상단 ‘업데이트 안내’로 이번 버전의 설명을 미리 볼 수 있고 새 버전 안내·진행률·적용 버튼도 같은 창에서 제공합니다.

1. 버전·CHANGELOG를 갱신하고 `npm test`, `npm run desktop:check`로 검증합니다.
2. `npm run build:desktop -- --config.directories.output=release/1.6.015`처럼 해당 표시 버전 폴더에 빌드합니다. 소스를 커밋하고 표시 버전 태그와 함께 푸시합니다.
3. 사용자가 릴리즈 준비를 지시했을 때 로그인된 GitHub CLI로 `npm run release:github`를 실행하면 소스 저장소에 초안과 Setup·blockmap·Portable ZIP·latest.yml을 올립니다. 설치 파일 체크섬, 버전 및 소스 커밋을 확인하며 이미 게시된 버전을 덮어쓰지 않습니다.
4. 초안을 검토하고 GitHub의 Publish release를 누릅니다. 또는 명시적으로 `npm run release:github -- --publish`로 게시합니다. 초안·프리릴리즈는 정식 앱에 전달되지 않습니다.

표시 버전 `1.6.015`의 소스 태그는 `v1.6.015`입니다. 공개 릴리즈 태그는 `v1.6.15`, 업데이트 메타데이터는 `1.6.15`를 사용합니다. 두 태그는 같은 커밋을 가리킵니다.

## GitHub Actions

Actions의 **Windows release** 워크플로는 수동 실행합니다. 기본값은 Windows 빌드·테스트·아티팩트 보관입니다. 릴리즈 초안이 필요하면 공식 저장소의 main에서 `prepare_release`를 켭니다. 초안 작업은 해당 저장소의 기본 `GITHUB_TOKEN`과 `contents: write` 권한으로 업로드합니다. [GitHub Actions 토큰 문서](https://docs.github.com/en/actions/tutorials/authenticate-with-github_token)

실제 이전 설치 버전→다음 공개 버전의 다운로드·재설치 전체 검증은 다음 릴리즈 게시 후 수행해야 합니다. 현재 검증은 업데이트 상태/오프라인 처리/저장·출력 보호 및 배포 메타데이터 연결을 확인합니다.

구현 참고: [electron-builder Auto Update](https://www.electron.build/v26/docs/features/auto-update/).
