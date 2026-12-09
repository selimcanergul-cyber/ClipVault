# 📋 ClipVault – Smart Clipboard Manager

**ClipVault** is an Electron-based desktop clipboard manager for Windows, macOS, and Linux. It automatically stores copied text, code, links, and images, allowing you to search, organize, tag, and favorite clipboard history.

> **Current Version:** 1.4.0  
> **Status:** Active development

## ✨ Features

- **Clipboard Monitoring:** Automatically saves clipboard content in the background when enabled.
- **Clipboard History:** Keeps a searchable history of copied content.
- **Smart Classification:** Automatically classifies entries as text, code, or links.
- **Tags & Favorites:** Organize important clipboard entries.
- **Smart Duplicate Detection:** Re-copying existing content moves the existing entry to the top instead of creating a duplicate. Existing tags, favorites, and metadata are preserved.
- **Image Clipboard Support:** Detects and stores copied images with thumbnails and previews.
- **Quick Paste:** Use `Ctrl + Alt + 1–9` to paste recent clipboard entries.
- **Global Shortcut:** Use `Ctrl + Alt + V` to show or hide the application on Windows and Linux. macOS uses `Cmd + Alt + V`.
- **Sensitive Data Detection:** Uses heuristic detection to prevent many types of sensitive text from being saved.
- **Themes:** Supports light and dark themes.
- **JSON Export:** Export clipboard history as JSON.
- **System Tray:** The application can continue running in the system tray when its window is closed.

## 🖼️ Image Clipboard Support

ClipVault can detect copied image data and store images in the clipboard history.

- Supports PNG, JPEG, and WEBP image data.
- Displays image thumbnails in a dedicated Images category.
- Provides an enlarged image preview.
- Allows images to be copied back to the clipboard.
- Supports image tagging, favorites, searching, filtering, and deletion.
- Uses SHA-256 hashes to detect identical image data.

**Limitations:**
- Copying an image file directly from File Explorer or Finder is not detected as image data.
- Visually similar images with different underlying bytes are treated as separate images.
- Image clipboard content is not covered by the sensitive text detection system.
- Images are stored locally and are not encrypted.

## 🔁 Smart Duplicate Detection

When previously saved text is copied again, ClipVault moves the existing entry to the top instead of creating a new one.

- Preserves the original entry ID.
- Keeps existing tags and favorite status.
- Updates the last-copied timestamp.
- Maintains the correct Quick Paste order.
- Normalizes certain invisible differences, such as line endings and trailing whitespace.

Meaningful differences such as indentation, internal spaces, and letter case are preserved.

## ⚡ Quick Paste

Quick Paste lets you access recent clipboard entries using global keyboard shortcuts.

| Shortcut | Action |
|---|---|
| `Ctrl + Alt + 1` | Paste the newest entry |
| `Ctrl + Alt + 2` | Paste the second newest entry |
| `Ctrl + Alt + 3–9` | Paste the corresponding entry |

- Works independently of the current search and category filter.
- Writes the selected content to the clipboard and attempts to paste it into the active application.
- If automatic pasting fails, the content remains in the clipboard and can be pasted manually with `Ctrl + V`.
- Quick Paste can be disabled from the application sidebar.
- Image entries are not included in Quick Paste.

**Platform limitations:**
- Windows uses PowerShell to send the paste shortcut. It may not work with elevated applications.
- macOS requires Accessibility permission for ClipVault.
- Linux requires `xdotool`; Wayland environments may have limitations.
- On Windows, `Ctrl + Alt` can conflict with AltGr keyboard combinations.

## ⌨️ Global Shortcut & Startup

- `Ctrl + Alt + V` is the main Windows shortcut for showing or hiding ClipVault.
- Windows-specific shortcut integration uses a `.lnk` shortcut.
- The application includes an optional Windows startup setting.
- Startup behavior and shortcut integration are covered by automated tests.

Actual global shortcut behavior may depend on operating system settings and conflicts with other applications.

## 🔒 Security & Privacy

- Clipboard data is stored locally.
- The application does not intentionally send clipboard data to external servers.
- Sensitive text detection uses heuristic patterns for items such as tokens, API keys, passwords, IBANs, and other sensitive-looking values.
- Sensitive detection is not perfect and may produce false positives or miss some values.
- Clipboard history and image files are not encrypted.
- Avoid relying on ClipVault as a secure password manager.

## 🚀 Getting Started

### Requirements

- [Node.js](https://nodejs.org/) LTS
- npm

### Installation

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

Run automated tests:

```bash
npm test
```

## 📦 Building

ClipVault uses Electron Builder.

```bash
npm run dist:win
npm run dist:mac
npm run dist:linux
```

| Platform | Package |
|---|---|
| Windows | `.exe` (NSIS) |
| macOS | `.dmg` |
| Linux | `.AppImage` |

Build each platform in its appropriate environment where possible.

**Windows v1.4.0:** The Windows 64-bit installer was successfully built using Electron Builder.

The application is currently unsigned. Windows SmartScreen and macOS Gatekeeper may display security warnings.

## 🧪 Test Status

**Latest automated test run: 206 tests passed, 0 failed.**

The automated test suite covers:

- Clipboard classification and history management.
- Duplicate detection and entry ordering.
- Image metadata, storage, and clipboard handling.
- Quick Paste behavior and error handling.
- Sensitive data detection.
- Windows shortcut and startup-related logic.
- Platform-specific code isolation.

Automated tests do not replace testing the complete application in a real desktop environment. Actual global shortcuts, clipboard interactions, and platform-specific behavior should be verified on each operating system.

## 🏗️ Project Structure

```text
main.js                 Main Electron process
preload.js              Secure renderer bridge
app.js                  Renderer application logic
index.html              Application interface
style.css               Application styles
clipboard-service.js    Clipboard monitoring and filtering
history.js              Clipboard history and duplicate detection
quick-paste.js          Quick Paste functionality
image-capture.js        Image clipboard handling
image-info.js           Image metadata detection
image-store.js          Image file storage
sensitive.js            Sensitive data detection
test/                   Automated tests
assets/                 Application icons and assets
```

## 🛠️ Technologies

- Electron
- Node.js
- JavaScript
- HTML5
- CSS3
- Electron Builder
- Node.js Test Runner

## 🗺️ Roadmap

- [ ] Encrypted local storage
- [ ] Perceptual image hashing for similar image detection
- [ ] Clipboard file support
- [ ] Image Quick Paste
- [ ] Automatic cleanup based on entry age
- [ ] Code signing
- [ ] Automated multi-platform builds with GitHub Actions

## 📄 License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

**Developed by [Selim Can Ergül](https://github.com/selimcanergul-cyber)**
