# GitHub Releases 자동 업데이트

소스 저장소 `Yeongphoto/invide-teleprompter`는 비공개를 유지합니다. 설치 파일만 공개 저장소 `Yeongphoto/invide-teleprompter-releases`에 배포합니다. 앱에는 GitHub 인증 토큰을 넣지 않습니다.

## 사용자 동작

- 1.6.002 이후 Setup으로 설치한 Windows 앱에서 지원합니다. 기존 앱은 이 버전의 Setup을 한 번 설치해야 합니다.
- 시작 10초 후 및 실행 중 4시간마다 정식 최신 릴리즈를 확인하고 다운로드합니다. 편집기 상단에서 수동 확인도 가능합니다.
- 다운로드 후 ‘재시작하여 업데이트’를 누릅니다. 출력창이 열렸거나 프로젝트가 미저장 상태면 적용을 보류하고 저장을 안내합니다. 작업 중 강제 재시작하거나 단순 종료 시 자동 설치하지 않습니다.
- 개발 실행·포터블 ZIP·웹은 자동 설치 대상이 아닙니다. 포터블은 새 ZIP으로 교체합니다. 인터넷이 없거나 공개 릴리즈가 없으면 편집·재생은 계속 작동합니다.

## 릴리즈 준비 및 게시

GitHub 릴리즈는 사용자가 지시할 때만 업로드합니다. 초안 생성도 이 규칙에 포함됩니다. 수정마다 버전·로컬 빌드·소스 커밋·태그를 관리하되, 해당 작업 자체를 릴리즈 업로드 승인으로 해석하지 않습니다.

사용자용 변경 설명은 `public/update-notes.json`에서 관리합니다. 이번 버전의 요약과 사용자가 체감하는 변화 3~6개를 작성하고 표시 버전을 맞춥니다. 빌드 검사와 릴리즈 게시 명령에서 이를 확인합니다. 개발용 CHANGELOG는 별도로 유지하며 릴리즈 본문에 그대로 복사하지 않습니다. 1.6.003부터 상단 ‘업데이트 안내’로 이번 버전의 설명을 미리 볼 수 있고 새 버전 안내·진행률·적용 버튼도 같은 창에서 제공합니다.

1. 버전·CHANGELOG를 갱신하고 `npm test`, `npm run desktop:check`로 검증합니다.
2. `npm run build:desktop -- --config.directories.output=release/1.6.002`처럼 해당 표시 버전 폴더에 빌드합니다. 기본 빌드는 GitHub에 게시하지 않습니다.
3. 사용자가 릴리즈 준비를 지시했을 때 로그인된 GitHub CLI로 `npm run release:github`를 실행하면 공개 배포 저장소에 초안과 Setup·blockmap·Portable ZIP·latest.yml을 올립니다. 설치 파일 체크섬과 버전을 확인하며 이미 게시된 버전을 덮어쓰지 않습니다.
4. 초안을 검토하고 GitHub의 Publish release를 누릅니다. 또는 명시적으로 `npm run release:github -- --publish`로 게시합니다. 초안·프리릴리즈는 앱에 전달되지 않습니다.

표시/소스 태그는 `1.6.002`/`v1.6.002`, 공개 릴리즈 태그와 업데이트 메타데이터 버전은 정상 SemVer인 `v1.6.2`/`1.6.2`를 사용합니다.

## GitHub Actions

태그 푸시로는 실행하지 않으며 `workflow_dispatch`로 수동 실행합니다. 기본값은 Windows 빌드·기본 테스트·아티팩트 보관만 수행합니다. 사용자가 릴리즈 업로드를 지시한 경우에만 `prepare_release`를 켭니다. 공개 배포 저장소의 **Contents: Read and write** 권한만 가진 fine-grained token을 소스 저장소 Actions secret `RELEASE_TOKEN`에 등록해야 초안을 업로드할 수 있습니다. 토큰 없이도 빌드 아티팩트는 생성됩니다. 토큰은 앱/소스 파일에 저장하지 않습니다.

실제 이전 설치 버전→다음 공개 버전의 다운로드·재설치 전체 검증은 다음 릴리즈 게시 후 수행해야 합니다. 현재 검증은 업데이트 상태/오프라인 처리/저장·출력 보호 및 배포 메타데이터 연결을 확인합니다.

구현 참고: [electron-builder Auto Update](https://www.electron.build/v26/docs/features/auto-update/).
