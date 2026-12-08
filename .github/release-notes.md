The second alpha of Wayfare, a desktop API client for macOS, Windows and Linux. It is an early test build: expect rough edges.

## Changed since alpha.1

- **Windows and Linux:** the system title bar is gone. The top bar drags the window and holds minimise, maximise and close.
- **Linux:** a fix for the window not resizing.
- **Linux:** the `.deb` and `.rpm` now give Wayfare its name and icon when switching windows.
- **Fedora:** there is now an `.rpm`.

If you installed the alpha.1 `.deb`, remove it first (`sudo apt remove wayfare`): both carry the same package version.

## What's in it

- **Requests:** all the usual methods and `QUERY`, with JSON, text, form-data, URL-encoded and binary bodies.
- **Responses:** status, size, a timing breakdown, headers, cookies, and the body formatted.
- **Collections:** saved requests and folders, one YAML file each, with Postman import and export.
- **Environments:** `{{variables}}` filled in as you send, with Postman-format import and export.
- **History:** what you sent, for each collection, ready to open again.
- **cURL:** paste a command into the URL bar, or copy any request as one.
- **Keyboard:** a command palette (⌘K or Ctrl K), and ⌘/Ctrl T, W, S and Enter.
- **Settings:** theme, redirects, retries, timeout, TLS verification and cookies.

## Downloads

| System | File |
|---|---|
| macOS 12 or later (Intel and Apple silicon) | `…-macos-universal.zip` |
| Windows 10 or 11, 64-bit | `…-windows-x64.zip` |
| Ubuntu 24.04+ or Debian 13+ | `…-linux-amd64.deb` |
| Fedora | `…-linux-x86_64.rpm` |
| Other 64-bit Linux | `…-linux-x86_64.AppImage` |

These builds are **not signed**, so your system will warn you the first time. The [README](../../blob/main/README.md#install) says how to open them.

## Before you use it

- **Environment values are stored as plain text**, API keys included.
- History leaves out typed tokens and headers such as `Authorization`, but keeps URLs and request bodies as you typed them.
- Scripts and tests are not built yet.
- The AppImage and `.rpm` are new and have had little testing.
- An AppImage run on its own is not added to your applications, so Linux shows its ID (`com.wayfare.app`) and a generic icon. Use the `.deb` or `.rpm` to avoid that.

Please report problems in the repository's [issues](../../issues), with your system and its version.
