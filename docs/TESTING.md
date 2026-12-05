# What has been tested

This file separates what was actually verified from what was not. Last updated with build 0.1.0.

## Automated (`npm test`, Vitest — 36 tests, all passing)

- **Engine:** IR coercion, expression parsing, NL→flowchart, validation rules, auto-layout.
- **Code generation, all 8 stacks:**
  - Required files exist.
  - Every `.js/.jsx/.ts/.tsx` file parses and every `.json` is valid.
  - Integration placeholders are present.
- **Python, Flask, Django:** every `.py` file passes `py_compile`. The generated Python CLI runs with piped input and prints the correct branch.
- **JS and TS CLIs:** bundled with the in-app bundler and run inside the same console runtime the app uses. A record is added through the menu and `data.json` is written.
- **React:** the project bundles for the preview.
- **Feedback:**
  - Success only on `success: true`.
  - Network errors, invalid keys and 429 don't close the form.
  - A quota response closes it until the next UTC month, with no further requests.
  - It reopens with a recheck, backs off on post-reset refusal, and the spam guards work.
- **Generated Django app:** after migrations, create, edit (POST), list and delete were exercised via Django's test client.
- **Store:** import sanitisation (path traversal, size and count limits) and IndexedDB create/save/reload/duplicate/delete (fake-indexeddb).

## Manual / scripted in a real browser (headless Chromium via Playwright)

- All 12 pages render without console errors, on desktop (1280×800) and mobile (Pixel 7, dark mode). There is no horizontal overflow on mobile.
- **Idea → plan → create → generate → code editor → preview:** a React project rendered in the sandboxed preview iframe. Adding a record worked, and it persisted across a preview reload (storage relay).
- **Flowchart from text:** 6 nodes; undo, redo and auto-layout work; generating code works.
- **Workflow tests:** pass/fail is reported correctly, and a missing-input case is explained.
- **Python console (real Pyodide download):** interactive input via replay gives a clean transcript.
- **JavaScript CLI console:** interactive menu, add a record, "Saved", files shown.
- **Sketch2Code with real OpenCV.js and Tesseract.js:** a rendered flowchart was recognised as Start / Input / Decision / Output / End with all labels and 4 connections (`≥` was read as `=`). The correction UI works and the flowchart was created.
- **Feedback with a stubbed Web3Forms API and a fake clock:**
  - Validation works.
  - A network error doesn't close the form.
  - A quota response shows the exact "reviewing" message, the form is hidden and the draft is kept.
  - A reload shows the exact "reopen soon" message with no request sent.
  - At the UTC month rollover the form reappears without a refresh, with the draft restored.
  - A post-reset refusal closes it again; it reopens after the back-off, and a success screen is shown.
- **Electron (Linux build under Xvfb), from source and from the packaged asar build:**
  - The app loads from `app://`.
  - `window.desktop` exposes only its 5 members; `require` and `process` are absent.
  - The CSP header is present, path traversal is blocked, non-https URLs are rejected, and navigating away is blocked.
  - Project creation and the preview work.

## Not verified

- **Local AI inference (WebLLM):** the test browser has no GPU adapter. Device detection and the "not available" message were verified, but model download and chat were not exercised here.
- **Android APK:** the Capacitor project was generated, but the APK was not built (no Android SDK in the build environment). Use the GitHub Action or Android Studio. Not tested on a phone.
- **Windows EXE:** the packaging config was verified with a Linux build. The NSIS/portable EXE is built by the GitHub Action on Windows and has not been run on Windows yet.
- **Live Web3Forms send with the configured key:** Web3Forms refuses requests from the build environment's data-centre IP before it checks the key (403: "Use our API in client side or contact support with server IP address"). The app classifies this as a network block (not the monthly limit), keeps the form open and keeps the draft. Send one test message from a normal browser to confirm delivery.
- **Real Web3Forms quota response:** detection relies on the documented message ("monthly submission limit"). The exact live response at quota could not be triggered.
