# FEELM PROMPT

Put your script on a teleprompter, a second monitor, or a tablet and control playback from your PC.

**Interface languages** · 한국어 · English · 日本語 · 简体中文 · Español

[Open the web editor](https://invide-teleprompter.web.app/) · [Windows x64 Setup](https://github.com/Yeongphoto/feelm-prompt/releases/download/v1.6.24/FEELM-PROMPT-1.6.024-x64-Setup.exe) · [Portable ZIP](https://github.com/Yeongphoto/feelm-prompt/releases/download/v1.6.24/FEELM-PROMPT-1.6.024-x64-Portable.zip) · [1.6.024 release notes](https://github.com/Yeongphoto/feelm-prompt/releases/tag/v1.6.24)

[Get the source](https://github.com/Yeongphoto/feelm-prompt/archive/refs/heads/main.zip) · [한국어 안내](#한국어-안내) · [MIT license](LICENSE)

### Try FEELM PROMPT BETA

Use the [stable release](https://github.com/Yeongphoto/feelm-prompt/releases/latest) for live work. [`beta`](https://github.com/Yeongphoto/feelm-prompt/tree/beta) is the development branch for a separate Windows app. You can keep both editions installed. Each has its own settings, local Take history and updates.

Look for **FEELM PROMPT BETA** marked **Pre-release** in [Releases](https://github.com/Yeongphoto/feelm-prompt/releases). If none is listed, the beta is available from source only. Choose the **BETA Setup** for automatic beta updates. The portable ZIP requires manual replacement. Use **Save As** to test a copy of a `.prt` project. Saving to the original still changes that file in both editions.

## Quick start

1. Open the **web editor** in Chrome or Edge, or run the **Windows x64 Setup** installer. For **Portable**, extract the entire ZIP and open `FEELM PROMPT.exe`.
2. Choose **Language** next to the globe at the top of the editor. The web editor and Windows app each remember your choice. The controls and connected displays change language while your script stays as written.
3. Replace the sample script with your text. Keep **MONITOR 1** on for the director controls. You can use up to three displays and set horizontal or vertical mirroring separately on **MONITOR 2** and **MONITOR 3**.
4. Click **START**. On the web, allow pop-ups and window management when prompted. In the output window, press **Space** to play or pause, **← / →** to adjust speed, **↑ / ↓** to move one line, and **Esc** to close the outputs.

![FEELM PROMPT 1.6.022 Windows editor with an English sample script, display controls and mobile pairing](Docs/images/editor-en-1.6.022.png)

**Phone or tablet** — In the Windows app, choose **Pair mobile** (모바일 연결) under **MONITOR 3**, then **Create QR code** (QR 만들기). Scan with a device on the **same trusted private network** as your PC. Click **Done** (완료), then **START**. This read-only display uses an unencrypted local connection. Disconnect it when finished.

**Windows updates** — Setup installations from 1.6.015 onward download updates automatically. Save your work and close the outputs before restarting to apply an update. For 1.6.014 or earlier, run the current Setup once. For Portable, download and extract the new ZIP.

### Run from source

Install [Node.js](https://nodejs.org/) 22.12 or newer. Extract the source ZIP, open a terminal in the folder containing `package.json`, and run `npm ci` once. Then choose your platform.

- **Windows app** — Run `npm run desktop`.
- **Web editor** — Run `npm run dev` and open [localhost:5000](http://127.0.0.1:5000/) in Chrome or Edge. Allow pop-ups and window management when prompted. Mobile pairing requires the Windows app.

## 한국어 안내

FEELM PROMPT는 웹과 Windows에서 사용할 수 있는 오픈소스 프롬프터입니다. [MIT 라이선스](LICENSE)

[웹 편집기 열기](https://invide-teleprompter.web.app/) · [Windows x64 설치판](https://github.com/Yeongphoto/feelm-prompt/releases/download/v1.6.24/FEELM-PROMPT-1.6.024-x64-Setup.exe) · [포터블 ZIP](https://github.com/Yeongphoto/feelm-prompt/releases/download/v1.6.24/FEELM-PROMPT-1.6.024-x64-Portable.zip) · [1.6.024 릴리스 안내](https://github.com/Yeongphoto/feelm-prompt/releases/tag/v1.6.24)

### 베타 버전 먼저 써보기

실제 녹화와 강의에는 [최신 정식판](https://github.com/Yeongphoto/feelm-prompt/releases/latest)을 권장합니다. [`beta` 브랜치](https://github.com/Yeongphoto/feelm-prompt/tree/beta)에서 개발하는 **FEELM PROMPT BETA**는 정식판과 함께 설치할 수 있는 별도 Windows 앱입니다. 설정과 기기에 자동 저장된 Take 기록은 각각 관리합니다.

1. [릴리즈 목록](https://github.com/Yeongphoto/feelm-prompt/releases)에서 **Pre-release** 표시가 있는 **FEELM PROMPT BETA**를 찾으세요. 표시된 베타가 없다면 아직 소스로만 제공하는 단계입니다.
2. 베타 자동 업데이트를 받으려면 **BETA Setup**을 설치하세요. 정식판은 계속 정식 업데이트만 받습니다. 포터블은 ZIP을 직접 교체하세요.
3. 두 앱 모두 같은 `.prt` 파일을 엽니다. 원본에 저장하면 두 앱에서 열어 보는 파일이 함께 바뀌므로 테스트 전에 **다른 이름으로 저장**으로 사본을 만드세요. 테스트를 마치면 기존 정식판을 바로 실행할 수 있습니다.

**1.6.022**부터 웹과 Windows 앱에서 상단 지구본 옆 **언어** 메뉴로 한국어, English, 日本語, 简体中文, Español을 선택할 수 있습니다. 처음에는 기기 언어를 사용하며 지원하지 않는 언어인 경우 영어로 시작합니다. 선택한 언어는 웹과 앱에 각각 저장되며 대본과 프로젝트 파일에는 영향을 주지 않습니다.

설치판은 Setup 파일을 실행하고 안내에 따라 설치하세요. 포터블은 ZIP 전체를 풀고 `FEELM PROMPT.exe`를 실행하세요.

**모바일 보조 화면**을 사용하려면 Windows 앱 오른쪽 MONITOR 3 아래에서 **모바일 연결 → QR 만들기**를 누르고 같은 네트워크에 연결된 휴대폰이나 태블릿으로 스캔하세요. PC에서 **완료 → START**를 누르면 대본이 표시됩니다. 연결은 암호화되지 않으므로 신뢰하는 개인 네트워크에서만 사용하세요. [연결 및 사용 안내](Docs/모바일_보조화면.md)

**주소창 없이 보기**는 연결된 모바일의 대기 화면이나 대본을 한 번 탭하세요. 전체 화면을 지원하지 않는 iPhone에서는 Safari의 **공유 → 홈 화면에 추가 → 웹 앱으로 열기**를 사용하세요. 홈 화면에서 실행한 앱은 PC의 QR을 다시 촬영해 연결할 수 있습니다.

1.6.014부터 모니터1의 작은 자료창에서 출력 모니터의 자료를 켜거나 끄고 페이지를 넘길 수 있습니다. 출력 대본 위의 마우스 휠은 재생·정지 상태를 유지하며 위치를 옮깁니다. 자료는 임시로 열리며 .prt에는 저장되지 않습니다. [사용 안내](Docs/PDF_강의자료.md)

속도는 -1~5, 0.5 단위이며 기존 속도 1의 이동량은 새 속도 2에 해당합니다. 0은 일시정지이고 Space/재생 버튼으로 0.5 재생을 시작합니다. 음수는 역재생입니다. 변경 내역은 [CHANGELOG.md](CHANGELOG.md), 버전 관리 규칙은 [AGENTS.md](AGENTS.md)를 참고하세요. `npm run version:sync`는 패키지 버전에서 화면 표시와 배포 파일명을 맞추며 앱 빌드와 운영 배포 전에 자동 실행됩니다.

출력창에서 마우스 왼쪽 버튼을 누르고 위아래로 드래그하면 대본을 밀어 이동할 수 있습니다. 텍스트 선택은 비활성화되고 모든 출력창에 같은 대본 위치가 적용됩니다. 화면 축소와 상하 반전도 반영하며, 재생 중에는 드래그하는 동안 잠시 멈췄다가 놓으면 이어서 재생합니다. 컨트롤러 버튼에서는 드래그를 시작하지 않습니다.

## 프로젝트 파일 저장과 불러오기 (1.6.003)

- 편집기 상단의 **저장**(Ctrl+S), **다른 이름으로 저장**(Ctrl+Shift+S), **불러오기**(Ctrl+O)를 사용합니다. 대본 편집 중에도 단축키가 작동합니다.
- **+ 새 프로젝트**는 빈 대본과 시간·테이크가 0인 새 기록으로 시작합니다. 출력 설정은 유지하며 미저장 변경은 확인합니다. 저장 위치도 초기화되므로 첫 저장에서 새 파일 위치를 선택합니다.
- `.prt` 파일 하나에 대본과 출력 설정, 편집 위치, 모든 세션·TAKE·T/E 스탬프·낭독 구간·감산 이력을 저장합니다. 웹과 앱에서 같은 파일을 서로 불러올 수 있습니다.
- 앱은 처음 저장할 때 위치를 선택하고 이후 같은 파일에 저장합니다. 다른 이름으로 저장은 새 파일을 만들고 이후 저장 대상을 그 파일로 바꿉니다.
- HTTPS 또는 localhost의 지원되는 Chrome/Edge도 파일 선택과 덮어쓰기를 사용합니다. 미지원 브라우저는 파일 다운로드와 선택으로 동작하며, 다른 이름으로 저장에서 파일 이름을 입력할 수 있습니다. 다운로드 완료는 페이지가 확인하지 못하므로 실제 다운로드된 파일을 확인하세요.
- 불러올 때 기존 출력창을 닫고 저장 당시 상태를 복원합니다. 진행 중 저장한 TAKE는 시간이 멈춘 상태로 불러오고 START → Space로 같은 TAKE의 저장된 시간부터 다음 T를 기록합니다. 파일을 닫아 둔 시간은 포함하지 않습니다. 이미 종료한 TAKE 다음에는 새 TAKE가 시작됩니다.
- 미저장 변경사항은 파일명 옆에 표시하고 불러오기/종료 시 확인합니다. 잘못된 파일과 불러오기 취소는 현재 대본·기록을 유지합니다. 한도는 파일당 50MB입니다.
- 기존 `.html` 대본은 **HTML 가져오기**, 대본만 별도 저장은 **HTML 내보내기**를 사용합니다. 내보낼 때 기기에서 본문을 분석해 다섯 가지 지원 언어 중 하나를 HTML 문서 언어로 지정합니다. 짧거나 여러 언어가 섞인 대본은 판별이 부정확할 수 있으며, 판별 근거가 부족하면 언어 속성을 생략합니다. 대본 내용은 바뀌지 않습니다.
- 프로젝트 파일은 **수동 저장**입니다. 기록의 로컬 자동 저장은 계속되지만 대본·설정까지 파일에 자동 저장하는 기능은 후속 단계입니다.
- 이미지는 붙여넣을 때 Base64로 내장해 `.prt`와 HTML 파일 하나에 함께 저장합니다(1.6.001). PNG/JPEG/GIF/WebP/BMP/AVIF를 지원하고 변환하는 이미지 한 장은 10MB 이하입니다. 외부 사이트에서 다운로드를 막으면 이미지 파일을 복사해 다시 붙여넣어 주세요. 불러오기에서도 이미지를 유지하며 별도 이미지 폴더는 필요하지 않습니다.

파일 규격과 복원 정책은 [프로젝트 파일 규격](Docs/프로젝트_파일_규격.md), 이번 버전의 범위와 검증은 [1.6 기능과 검증](Docs/1.6_기능_및_검증.md)을 참고하세요.

## 앱 자동 업데이트

상단 **업데이트 안내**에서 이번 버전의 변경 내용을 확인할 수 있습니다(1.6.003). 새 버전의 설명·다운로드 진행률·재시작 적용도 같은 창에서 제공합니다.

1.6.015부터 **Setup으로 설치한 앱**은 이 저장소의 새 버전을 자동으로 확인하고 다운로드합니다. 1.6.014 이하의 설치판을 사용한다면 [최신 릴리스](https://github.com/Yeongphoto/feelm-prompt/releases/latest)에서 Setup을 내려받아 한 번 수동으로 설치하세요. 자동 다운로드가 끝나면 프로젝트를 저장하고 출력창을 닫은 뒤 상단의 ‘재시작하여 업데이트’를 누르세요. 포터블은 새 ZIP을 내려받아 수동으로 교체하세요. [릴리스·관리 절차](Docs/GitHub_자동업데이트.md) · [이전 버전 아카이브](https://github.com/Yeongphoto/invide-teleprompter-releases/releases)

## 제작 기획

[감독 컨트롤룸 제작 기획서](Docs/컨트롤룸_제작기획서.md): 플로팅 감독 패널, 테이크·시간 기록, 재독 구간 교체와 편집용 기록을 단계별로 개발하는 계획입니다.

## 출력 화면에 맞춰 편집하기

편집기에서 감독 화면과 같은 1920×1080 대본을 편집합니다. 크기·행간·좌우 여백·정렬을 바꾸면 두 화면의 줄바꿈이 함께 바뀝니다. 글꼴은 맑은 고딕으로 통일하고 붙여넣기와 파일 불러오기 시 굵게, 밑줄, 색상을 유지합니다.

오른쪽 패널에서 모니터 출력과 좌우·상하 반전을 정하고 강의 자료를 불러옵니다. 창 높이가 작으면 설정만 따로 스크롤할 수 있습니다. **Take 기록**과 **START**는 오른쪽 아래에 고정됩니다.

도구 모음 오른쪽의 **편집 영역 확대**를 누르면 패널이 접히고 Take 기록과 START가 상단으로 이동합니다. 같은 버튼을 다시 누르면 보고 있던 자료와 설정이 그대로 나타납니다. 창 크기를 바꾸면 편집기 배율만 달라집니다.

MONITOR 1~3을 선택하여 최대 세 화면에 출력합니다. MONITOR 1은 편집기가 있는 화면의 감독 출력이며, MONITOR 2·3은 외부 화면의 출연자 출력입니다. 출력 수만큼 실제 화면이 필요합니다. 감독 출력은 편집기와 같은 화면에 별도 창으로 열립니다.

편집기에서 커서를 놓으면 해당 텍스트가 두 출력창의 중앙 가이드선에 정렬됩니다. 글자 크기, 줄바꿈, 반전 설정에 관계없이 텍스트 위치를 기준으로 맞추며, 재생 중에 커서를 이동하면 해당 위치부터 재생을 이어갑니다.

This repository contains the teleprompter web source, the Windows Electron app, and the Firebase Hosting configuration.

## Files

- `public/ui-language.js` contains the shared UI translations and language selection logic.
- `public/control-room.js` contains the shared director panel layout and take controls.
- `public/take-recorder.js` manages take clocks, reading segments, checkpoints and exported records.

- `public/index.html` is the shared entry point for the web and desktop app.
- `public/404.html` is the existing Firebase 404 page.
- `firebase.json` serves the `public` directory.
- `.firebaserc` selects the existing `invide-teleprompter` Firebase project.

`desktop/` contains the Electron app shell and loads the shared web entry point.

## Work locally

Install [Node.js](https://nodejs.org/) and run:

```powershell
npm install
npm run dev
```

Open the local URL printed by the Firebase Hosting emulator. Edit `public/index.html`, then reload the page. Browser popup permission may be needed for the teleprompter display windows.

### Orca browser check

In this Orca project, keep the `Teleprompter Local` terminal running. It runs `npm run dev` and serves the editable page at **http://127.0.0.1:5000/**. The page is open in an Orca browser tab; reload that tab after each edit. If the terminal has stopped, run `npm run dev` again in a project terminal, then open the same URL in Orca's built-in browser. The Firebase configuration fixes the local Hosting port at 5000 so the address stays the same.

## Deploy

Sign in with an account that can deploy to the existing Firebase project:

```powershell
npx firebase login
npm run deploy
```

For a temporary preview channel, run `npm run preview`. Hosting only deploys `public/`; no build step is required. Check the project ID in `.firebaserc` before deploying if your account has access to multiple projects.

## Multi-screen prompt windows

Open the editor in current Chrome or Edge. Select up to three outputs (MONITOR 1, 2, and 3), then press START. Allow the site's **window management** permission and popups if prompted. MONITOR 1 opens on the editor display; MONITOR 2 and 3 use external displays ordered by screen coordinates. Each prompt window asks to open fullscreen on its assigned display. If the browser does not enter fullscreen automatically, click **Full screen** (전체화면) in that prompt window.

Both prompt windows use the same 1920×1080 content canvas. It scales uniformly to fit each display, leaving black margins when aspect ratios differ, so text wraps in the same places. Press Escape in a prompt window to close the prompt session; leaving Fullscreen API mode also closes the other prompt window. Browser handling of Escape in a fullscreen popup can vary, so check this on the actual camera displays before a shoot. If the browser lacks the Window Management API, automatic placement on extended displays is unavailable.

The **Full screen (all windows)** button requests fullscreen for all open prompt windows on their assigned screens. Chrome may reject fullscreen in a window that did not receive the click; if this happens, the app reports the blocked requests and that window's button remains available for a direct click.

## Windows 앱과 웹 동시 개발

`public/index.html` 한 파일을 수정하면 Firebase 웹과 Electron 앱에 같은 편집·재생 기능이 반영됩니다. Node.js 22.12 이상을 사용하세요.

```powershell
npm install
npm run dev             # Firebase 웹 로컬 검증
npm run desktop         # Electron 앱 실행 (첫 실행 시 바이너리 다운로드)
npm run desktop:check   # 실제 창 생성·크기·동시 종료 검사 (테스트 창이 잠깐 표시됨)
npm run build:desktop   # Windows x64 설치 파일 및 Portable ZIP 생성
```

앱에서는 화면 관리·팝업·전체화면 권한 요청 없이 START로 출력 창을 만듭니다. 출력은 모니터 전체 영역에 테두리 없는 고정 창으로 표시되고, 제목 표시줄·최대화 버튼이 없으며 이동·크기 변경이 차단됩니다. ESC 또는 출력 창 하나를 닫으면 출력 창들이 함께 닫히고 편집창은 유지됩니다.

MONITOR 1은 START 시 편집기가 있는 화면에 배치됩니다. MONITOR 2·3은 외부 화면을 좌표 순서대로 사용합니다. 노트북과 외부 화면 하나에서는 MONITOR 1·2를 켜세요.

빌드 결과는 `release/`에 생성됩니다.

- `*-x64-Setup.exe`는 Windows 설치 프로그램입니다.
- `*-x64-Portable.zip`은 압축을 모두 풀고 정식판은 `FEELM PROMPT.exe`, 베타판은 `FEELM PROMPT BETA.exe`를 실행합니다.

앱에는 HTML이 포함되어 인터넷 없이 실행할 수 있습니다. 웹 업데이트는 `npm run deploy`, 앱 업데이트는 다시 빌드한 실행 파일 배포로 반영합니다. 웹 주소를 Chrome에서 열면 Chrome의 권한 조건이 그대로 적용됩니다. 실행 파일은 현재 코드 서명 인증서 없이 빌드합니다.

1.5에서는 MONITOR 1 감독 패널에 현재 재생/정지 상태와 속도가 표시됩니다. 어느 출력창에서든 재생 버튼과 Space는 두 출력 창을 함께 제어하고 ←/→는 속도를 0.5씩 조절합니다. 컨트롤러는 텍스트 반전과 관계없이 읽을 수 있도록 표시됩니다. ↑는 프롬프트 내용을 아래로 한 줄, ↓는 위로 한 줄 이동합니다. 편집 영역에서 방향키는 일반적인 커서 이동으로 작동합니다.

### 테이크 기록

출력창을 연 뒤 첫 Space 재생으로 테이크 기록도 자동 시작합니다. 이후 Space는 같은 테이크에서 재생/일시정지를 전환합니다. 기록 종료 후에는 기록 시작 버튼으로 새 테이크를 만드세요. 기록·낭독 시간은 감독 패널 맨 위에 크게 표시하고 오른쪽 끝의 세로 표시는 중앙 대본의 진행 위치를 보여줍니다. 세로 표시는 위치 확인용이며 클릭 탐색이나 카메라 TC 표시는 제공하지 않습니다.

프롬프트가 정지되어도 기록 경과는 계속 증가하며, 누적 낭독은 정방향 재생 시간만 포함합니다. 로컬 저장소는 웹과 앱에서 각각 독립적입니다. 중요한 테이크는 기록 내보내기로 JSON을 백업하세요. 비정상 종료 시 마지막 저장 시점까지만 중단 기록으로 복구합니다.

**세션 초기화**는 진행 중 기록을 종료·보관하고 시간을 0으로 초기화합니다. 대본·편집 커서·재생 위치·속도는 유지하고 재생은 멈춥니다. 다음 Space에서 새 세션의 TAKE 01을 시작합니다. 대본을 수정하거나 완전히 교체해도 세션과 테이크는 자동 초기화하지 않습니다. 이전 기록은 세션 번호와 함께 최근 목록과 JSON에 남으며 기록 삭제는 제공하지 않습니다. 초기화 후 앱을 다시 열어도 새 세션의 대기 상태와 테이크 번호를 유지합니다.

`npm test`로 시간 규칙을 검증할 수 있습니다.

재생과 정지 시 대본 왼쪽에 **T1 시작 / T1 끝** 편집점을 각각 보존합니다. 재개할 때마다 **T2, T3, T4…**로 이어지며 각 T는 시작·끝 한 쌍을 갖습니다. 시작점은 빨강, 이전 T의 끝점은 회색으로 표시합니다. 두 스탬프는 같은 모양입니다. 겹치면 왼쪽 한 자리에 최근 T의 최근 편집점만 보이고 Hover로 겹친 기록을 확인합니다. 기록한 앞쪽 위치로 돌아가 이전 시간 표본과 연결되면 겹치는 구간을 자동 감산합니다. 미기록 위치에서는 감산하지 않은 이유를 안내합니다. 같은 위치나 앞으로 이동해서 재개하면 감산하지 않습니다. **구간 교체 되돌리기**로 마지막 교체를 취소할 수 있습니다. 큰 낭독 숫자는 감산 결과이며, 기록 경과와 원본 누적시간은 감산하지 않습니다.

대본 수정은 **E1** 이력으로 표시합니다. 정지·재개 사이의 연속 입력은 한 수정 스탬프로 묶고, 수정 전후의 변경하지 않은 본문 위치를 연결합니다. 예를 들어 5줄까지 읽고 6줄을 수정한 뒤 4줄에서 재개하면 1~3줄 기록은 유지하고 기존 4~5줄 시간만 교체합니다. T/E 번호는 TAKE 번호와 별개이며 새 테이크에서 다시 시작합니다. 스탬프는 대본 위치를 따라 움직이고 출연자 화면에는 표시하지 않습니다.

OK컷은 100ms 텍스트 위치 표본에 기반한 예상시간입니다. 카메라 TC와 동기화된 값은 아닙니다. 중앙에 유효한 텍스트가 없거나 대본 수정 후 이전 기록 위치를 연결하지 못하면 자동 감산하지 않습니다. JSON 형식 4에 대본 버전·위치 표본·채택/제외 구간·T/E 스탬프를 보존합니다. 한 번에 여러 영역을 교체하거나 전체 대본을 바꾸는 경우에는 일부 위치 연결을 보류할 수 있습니다.

GitHub 릴리즈는 초안 업로드를 포함해 사용자 지시 시에만 준비합니다. 매 수정의 로컬 빌드·소스 버전 관리는 계속합니다. [다중 모니터 성능 점검](Docs/다중모니터_성능점검.md)을 참고하세요.

Take 기록은 START 옆에서 켜고 끕니다. 출력 중에는 선택이 고정됩니다. OFF는 첫 재생부터 일시정지 중에도 흐르는 경과 시간만 표시하고 다음 START에서 0으로 시작합니다. 기존 기록은 보존하고 선택은 .prt에 저장합니다. OFF의 시간은 임시 표시로 기록 파일에 추가하지 않습니다.

처음 실행 시 Take 기록은 OFF입니다. 프로젝트에 저장한 선택은 그대로 복원합니다. .prt에 저장한 글자 크기·행간·여백·정렬을 편집기와 출력창에 함께 적용합니다.

Take ON에서는 Space와 재생 버튼 모두 기록을 함께 시작합니다. 기록 마침은 재생을 멈추고 기록을 보관하며 다음 재생에서 새 TAKE를 시작합니다. [Take 검토 결과](Docs/Take_기능_검토_1.6.007.md)를 참고하세요.

### TXT 대본

상단 저장 행의 **TXT 불러오기 / TXT 내보내기**로 일반 텍스트 대본을 교환합니다. 불러오기는 현재 대본을 교체하며 기존 테이크 기록을 유지합니다. TXT에는 이미지·서식·기록이 포함되지 않으므로 전체 작업은 `.prt`로 저장하세요.
