# 📋 ClipVault – Smart Clipboard Manager

ClipVault is an Electron-based desktop clipboard manager for Windows, macOS, and Linux. It automatically saves copied text, code snippets, and links to your clipboard history, allowing you to search, organize, tag, and favorite your entries.

![ClipVault Screenshot](screenshot.png)

**Current Version:** v1.1.2

**Project Status:** Under development. See the [Testing Status](#testing-status) section for details.

## ✨ Features

- **Background Clipboard Monitoring:** Automatically saves clipboard changes when monitoring is enabled. The application continues running in the system tray after the window is closed. Disabling monitoring properly stops the background monitoring loop in the main process.
- **Clipboard History & Search:** Instantly search through clipboard content and tags. Entries are automatically classified as links, code, or plain text using heuristic detection.
- **Favorites & Tags:** Mark important entries as favorites and organize them with custom tags.
- **Keyboard Shortcuts:**
  - `Ctrl+Alt+V` (macOS: `Cmd+Alt+V`) – Show or hide the application window.
  - `Alt+V` – Add clipboard content.
  - `/` or `Ctrl+K` – Open search.
  - `1`–`9` – Copy one of the first nine entries.
- **Sensitive Information Filtering (Heuristic):** Detects and blocks potential secrets, including private keys, JWTs, AWS/GitHub/GitLab/Slack/Stripe/Google/npm tokens, Bearer tokens, credential-containing URLs, password assignments, payment card numbers (Luhn check), Turkish ID numbers, IBANs, and long random-looking strings.
  
  Detected sensitive content is never sent to the UI. Only a notification indicating that the content was blocked is sent.
- **macOS Support:** Clicking the Dock icon restores the application window.
- **Additional Features:** JSON export and light/dark themes.

## 🔒 Security & Privacy

- Clipboard data is stored locally and is not sent over the internet. The application does not make network requests and uses a strict Content Security Policy (CSP).
- Electron security settings:
  - `contextIsolation` enabled.
  - `sandbox` enabled.
  - `nodeIntegration` disabled.
  - A restricted API with only six exposed functions is provided through `preload.js`.
  - IPC calls are accepted only from the application's own window.
  - External links are opened only if they use `http` or `https`.

**Important Storage Limitation:** Clipboard entries are currently stored without encryption in Electron's local application storage directory. Other programs running under the same operating system user account may be able to read this data. Encrypted storage has not yet been implemented.

**Sensitive Information Detection Disclaimer:** Detection is heuristic and not guaranteed to catch every secret. Some formats, such as hexadecimal keys, may be missed, while harmless content may occasionally be blocked. Do not rely on this feature as your only protection when copying real credentials or secrets.

## 🚀 Getting Started

### Requirements

- [Node.js](https://nodejs.org/) LTS
- npm

### Run Locally

Clone the repository:

```bash
git clone https://github.com/selimcanergul-cyber/ClipVault.git
cd ClipVault
```

Install dependencies:

```bash
npm install
```

Start the application:

```bash
npm start
```

Run tests:

```bash
npm test
```

## 📦 Building Installers

The following commands are available:

```bash
npm run dist:win     # Windows (NSIS installer)
npm run dist:mac     # macOS (DMG)
npm run dist:linux   # Linux (AppImage)
```

Build output is generated in the `dist/` directory.

It is recommended to build each platform's installer on that respective operating system.

**Note:** The application is currently unsigned. Windows SmartScreen and macOS Gatekeeper may display security warnings.

### Download

The first public Windows release is available here:

[**Download ClipVault v1.1.2 for Windows**](https://github.com/selimcanergul-cyber/ClipVault/releases/tag/v1.1.2)

## 🗂️ Project Structure

```text
main.js                  Main process: window, tray, shortcuts, IPC
preload.js               Restricted renderer-to-main bridge
sensitive.js             Sensitive information detection
classify.js              Content type classification
clipboard-service.js     Clipboard reading, monitoring, filtering
index.html               UI structure and CSP
app.js                   UI logic and storage layer
style.css                Application styles
assets/icon.png          Application and tray icon
test/                    Unit tests
```

Storage operations are handled through the `Store` object in `app.js`. Moving to encrypted storage would primarily require changing this layer and adding an IPC handler in the main process.

## 🧪 Testing Status

| Area | Status |
|---|---|
| Sensitive information detection (30 tests) and clipboard service (31 tests) | 61/61 tests passed using a mocked clipboard |
| UI rendering: 500 entries, expansion, notifications | Passed in headless Chromium |
| UI logic | Passed with a mocked DOM smoke test |
| `main.js` and `preload.js` | Syntax checks only |
| Real Electron window, system tray, global shortcuts, clipboard monitoring | Not tested |
| `electron-builder` packaging (Windows/macOS/Linux) | Not tested |
| Password manager "sensitive clipboard" flag | Not tested; best-effort detection |

## ⚠️ Limitations

- Each clipboard entry is limited to **100,000 characters**. Larger entries are not saved and trigger a warning.
- The history is limited to **300 entries**. When the limit is reached, the oldest non-favorite entry is removed.
- Data is stored using browser `localStorage`, which generally has an approximate capacity of 5 MB. A warning is displayed if storage becomes full or writing fails.
- Long entries are initially displayed with approximately the first five lines. The **Expand** option reveals the full content.
- Copying and searching always use the complete entry.

## ⚙️ Electron Version Note

Starting with Electron 44, clipboard methods such as `readText`, `writeText`, `read`, and `has` return Promises, and `availableFormats()` has been removed.

This project is compatible with Electron 45. Clipboard calls are awaited, and returned values are validated as strings in `clipboard-service.js`.

**Do not downgrade Electron below version 44.**

## 🛣️ Roadmap

The following features are planned but have not been implemented yet:

- [ ] Encrypted storage using Electron `safeStorage`
- [ ] Launch at system startup
- [ ] Automatic deletion of old clipboard entries
- [ ] Image and file support
- [ ] Code signing and automated builds with GitHub Actions

## 📄 License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
