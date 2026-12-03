# GitHub Releases 자동 업데이트

공개 저장소 `Yeongphoto/feelm-prompt`에서 MIT 라이선스 소스와 Windows 배포 파일을 함께 관리합니다. [공식 릴리즈](https://github.com/Yeongphoto/feelm-prompt/releases)

## 사용자 동작

- 1.6.015부터 Setup으로 설치한 Windows 앱은 소스 저장소의 릴리즈를 확인합니다. 1.6.014 이하의 설치판은 기존 배포 주소를 사용하므로 통합 저장소에 새 Setup이 게시되면 한 번 수동으로 설치합니다. [이전 릴리즈 아카이브](https://github.com/Yeongphoto/invide-teleprompter-releases/releases)
- 시작 10초 후 및 실행 중 4시간마다 정식 최신 릴리즈를 확인하고 다운로드합니다. 편집기 상단에서 수동 확인도 가능합니다.
- 다운로드 후 ‘재시작하여 업데이트’를 누릅니다. 출력창이 열렸거나 프로젝트가 미저장 상태면 적용을 보류하고 저장을 안내합니다. 작업 중 강제 재시작하거나 단순 종료 시 자동 설치하지 않습니다.
- 개발 실행·포터블 ZIP·웹은 자동 설치 대상이 아닙니다. 포터블은 새 ZIP으로 교체합니다. 인터넷이 없거나 공개 릴리즈가 없으면 편집·재생은 계속 작동합니다.

## 릴리즈 준비 및 게시

GitHub 릴리즈는 사용자가 지시할 때만 업로드합니다. 초안 생성도 이 규칙에 포함됩니다. 수정마다 버전·로컬 빌드·소스 커밋·태그를 관리하되, 해당 작업 자체를 릴리즈 업로드 승인으로 해석하지 않습니다.

사용자용 변경 설명은 `public/update-notes.json`에서 관리합니다. 이번 버전의 요약과 사용자가 체감하는 변화 3~6개를 작성하고 표시 버전을 맞춥니다. 빌드 검사와 릴리즈 게시 명령에서 이를 확인합니다. 개발용 CHANGELOG는 별도로 유지하며 릴리즈 본문에 그대로 복사하지 않습니다. 1.6.003부터 상단 ‘업데이트 안내’로 이번 버전의 설명을 미리 볼 수 있고 새 버전 안내·진행률·적용 버튼도 같은 창에서 제공합니다.

1. 버전·CHANGELOG를 갱신하고 `npm test`, `npm run desktop:check`로 검증합니다.
2. `npm run build:desktop -- --config.directories.output=release/1.6.015`처럼 해당 표시 버전 폴더에 빌드합니다. 소스를 커밋하고 표시 버전 태그와 함께 푸시합니다.
3. 사용자가 릴리즈 준비를 지시했을 때 로그인된 GitHub CLI로 `npm run release:github`를 실행하면 소스 저장소에 초안과 Setup·blockmap·Portable ZIP·latest.yml을 올립니다. 설치 파일 체크섬, 버전 및 소스 커밋을 확인하며 이미 게시된 버전을 덮어쓰지 않습니다.
4. 초안을 검토하고 GitHub의 Publish release를 누릅니다. 또는 명시적으로 `npm run release:github -- --publish`로 게시합니다. 초안·프리릴리즈는 앱에 전달되지 않습니다.

표시 버전 `1.6.015`의 소스 태그는 `v1.6.015`입니다. 공개 릴리즈 태그는 `v1.6.15`, 업데이트 메타데이터는 `1.6.15`를 사용합니다. 두 태그는 같은 커밋을 가리킵니다.

## GitHub Actions

Actions의 **Windows release** 워크플로는 수동 실행합니다. 기본값은 Windows 빌드·테스트·아티팩트 보관입니다. 릴리즈 초안이 필요하면 공식 저장소의 main에서 `prepare_release`를 켭니다. 초안 작업은 해당 저장소의 기본 `GITHUB_TOKEN`과 `contents: write` 권한으로 업로드합니다. [GitHub Actions 토큰 문서](https://docs.github.com/en/actions/tutorials/authenticate-with-github_token)

실제 이전 설치 버전→다음 공개 버전의 다운로드·재설치 전체 검증은 다음 릴리즈 게시 후 수행해야 합니다. 현재 검증은 업데이트 상태/오프라인 처리/저장·출력 보호 및 배포 메타데이터 연결을 확인합니다.

구현 참고: [electron-builder Auto Update](https://www.electron.build/v26/docs/features/auto-update/).
