# INVIDE Teleprompter

This repository contains the editable, single-file **1.46** teleprompter and the configuration for the existing Firebase Hosting project.

## Files

- `public/index.html` is the source of truth. It is an exact copy of `D:\Coding\teleprompter\#원본\Tele 1.46.html` at import time. Edit this file for future changes.
- `public/404.html` is the existing Firebase 404 page.
- `firebase.json` serves the `public` directory.
- `.firebaserc` selects the existing `invide-teleprompter` Firebase project.

The old Hosting folder's `script_obfuscated.js` was generated from the readable 1.46 source and is not needed here. The Electron installer files in `D:\Coding\teleprompter\bin` are a separate build and are not included in this Hosting repository.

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

Open the editor in current Chrome or Edge. Select MONITOR 1 and/or 2, then press START. Allow the site's **window management** permission and popups if prompted. The app assigns MONITOR 1 to an external screen first, then MONITOR 2 to the next screen; the editor's screen is used last. Each prompt window asks to open fullscreen on its assigned display. If the browser does not enter fullscreen automatically, click **전체화면** in that prompt window.

Both prompt windows use the same 1920×1080 content canvas. It scales uniformly to fit each display, leaving black margins when aspect ratios differ, so text wraps in the same places. Press Escape in a prompt window to close the prompt session; leaving Fullscreen API mode also closes the other prompt window. Browser handling of Escape in a fullscreen popup can vary, so check this on the actual camera displays before a shoot. If the browser lacks the Window Management API, automatic placement on extended displays is unavailable.

The **전체화면 (모든 창)** button requests fullscreen for all open prompt windows on their assigned screens. Chrome may reject fullscreen in a window that did not receive the click; if this happens, the app reports the blocked requests and that window's button remains available for a direct click.
