# 📋 ClipVault – Smart Clipboard Manager

ClipVault is an Electron-based desktop clipboard manager for Windows, macOS, and Linux. It stores copied text, code, links, and images, making clipboard history searchable, organized, and easy to access.

<p align="center">
  <strong>Version 1.4.0</strong> · Open Source · MIT License
</p>

## 📥 Download

### Windows

[**⬇ Download ClipVault v1.4.0 for Windows (64-bit)**](https://github.com/selimcanergul-cyber/ClipVault/releases/download/v1.4.0/ClipVault-1.4.0-win-x64.exe)

### macOS

Coming soon.

### Linux

Coming soon.

For other releases, visit the [GitHub Releases](https://github.com/selimcanergul-cyber/ClipVault/releases) page.

---

## ✨ Features

- **Clipboard Monitoring:** Automatically monitors and saves clipboard content.
- **Clipboard History:** Keeps a searchable history of copied items.
- **Smart Classification:** Identifies text, code, and links.
- **Tags:** Organize clipboard entries with custom tags.
- **Favorites:** Mark important entries for quick access.
- **Smart Duplicate Detection:** Re-copying existing content moves the existing entry to the top instead of creating a duplicate.
- **Image Clipboard Support:** Detects and stores copied images.
- **Image Preview:** View stored images with thumbnails and previews.
- **Quick Paste:** Paste recent clipboard entries using keyboard shortcuts.
- **Sensitive Data Detection:** Uses heuristic patterns to identify potentially sensitive text.
- **System Tray:** Keep ClipVault running in the background.
- **Global Shortcut:** Quickly show or hide the application.

## 🖼️ Image Clipboard Support

ClipVault supports clipboard images in PNG, JPEG, and WEBP formats.

- Automatically detects copied image data.
- Stores images locally.
- Displays image thumbnails.
- Supports image previews.
- Allows copying stored images back to the clipboard.
- Supports image tags, favorites, and deletion.
- Uses SHA-256 hashes to detect identical image data.

**Limitations:**
- Copying image files directly from File Explorer or Finder is not the same as copying image data.
- Visually similar images with different file data are treated as separate images.
- Image data is not covered by the sensitive text detection system.
- Stored images are not encrypted.

## 🔁 Smart Duplicate Detection

ClipVault avoids creating unnecessary duplicate clipboard entries.

When previously saved content is copied again:

- The existing entry moves to the top.
- Its original ID is preserved.
- Existing tags and favorite status remain unchanged.
- The last-copied timestamp is updated.
- The Quick Paste order is updated accordingly.

## ⚡ Quick Paste

Quick Paste allows you to access recent clipboard entries using keyboard shortcuts.

| Shortcut | Action |
|---|---|
| `Ctrl + Alt + 1` | Paste the newest entry |
| `Ctrl + Alt + 2` | Paste the second newest entry |
| `Ctrl + Alt + 3–9` | Paste the corresponding entry |

Quick Paste uses the most recent saved entries regardless of the current search or category filter.

**Platform notes:**
- Windows uses PowerShell to simulate the paste shortcut.
- macOS requires Accessibility permissions.
- Linux requires `xdotool` and may have limitations under Wayland.
- If automatic pasting fails, the content remains in the clipboard for manual pasting.

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + Alt + V` | Show or hide ClipVault on Windows |
| `Cmd + Alt + V` | Show or hide ClipVault on macOS |
| `Ctrl + Alt + 1–9` | Quick Paste |

Windows also includes shortcut integration for launching the application when it is not running.

Shortcut behavior may depend on operating system settings and conflicts with other applications.

## 🔒 Security & Privacy

- Clipboard data is stored locally.
- ClipVault does not intentionally send clipboard data to external servers.
- Sensitive content detection uses heuristic patterns.
- Detection may produce false positives or miss sensitive information.
- Clipboard history and stored images are not encrypted.

**Important:** ClipVault is not a password manager or a secure storage solution. Avoid relying on it to protect confidential information.

## 🚀 Getting Started

### Requirements

- Node.js (LTS recommended)
- npm

### Clone the Repository

```bash
git clone https://github.com/selimcanergul-cyber/ClipVault.git
cd ClipVault
```

### Install Dependencies

```bash
npm install
```

### Start the Application

```bash
npm start
```

### Run Tests

```bash
npm test
```

## 📦 Building

ClipVault uses Electron Builder to package the application.

### Windows

```bash
npm run dist:win
```

### macOS

```bash
npm run dist:mac
```

### Linux

```bash
npm run dist:linux
```

| Platform | Package format |
|---|---|
| Windows | NSIS Installer (`.exe`) |
| macOS | Disk Image (`.dmg`) |
| Linux | AppImage (`.AppImage`) |

Builds should be performed and tested in their appropriate operating system environments.

**Current build status:** Windows 64-bit installer for v1.4.0 has been successfully generated. macOS and Linux releases are not yet available.

## 🧪 Automated Tests

**Latest test result: 206 passed, 0 failed.**

The automated test suite covers:

- Clipboard classification.
- Clipboard history management.
- Duplicate detection.
- Image capture and storage.
- Image metadata.
- Quick Paste behavior.
- Sensitive data detection.
- Windows startup and shortcut logic.
- Platform-specific code isolation.

Automated tests do not replace real-world testing of the complete application on each operating system.

## 🛠️ Technologies

- Electron
- Node.js
- JavaScript
- HTML5
- CSS3
- Electron Builder
- Node.js Test Runner

## 🗺️ Roadmap

- [ ] Encrypted local storage.
- [ ] Perceptual image hashing.
- [ ] Clipboard file support.
- [ ] Image Quick Paste.
- [ ] Automatic history cleanup.
- [ ] Code signing.
- [ ] Automated multi-platform builds with GitHub Actions.
- [ ] macOS and Linux releases.

## 📄 License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---

<p align="center">
  Developed by <a href="https://github.com/selimcanergul-cyber">Selim Can Ergül</a>
</p>
