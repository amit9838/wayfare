The first beta of Wayfare, a desktop API client for macOS, Windows and Linux.

## What a beta means

- **Features are frozen** until the beta is done: what changes now is fixes.
- **Your files are kept.** Collections, environments, history and runs from the alphas open as they are, and later versions will open what this one writes.
- It still has rough edges. Please report them (see the end).

## New since the last alpha

- **Reorder tabs** by dragging them, or with Alt (⌥) and ← or →. Long tab names fade out, and the tab bar scrolls with the wheel.
- **Scripts** switch between Before request and After response with tabs on their editor.
- **Binary bodies** show the chosen file's name and path in a box that fills the panel.
- **Runner:** the progress bar stacks a run's iterations, so each request keeps its column.
- **macOS:** a new glossy icon, with a dark version for dark mode (macOS 26 and later).
- **macOS:** built for Apple silicon (M1 or later) only, which halves the download. Intel Macs are no longer supported; the alphas still run on them.
- **Version:** the app, its installers and the Linux packages now say 0.2.0-beta.1.

## What's in it

- **Requests:** all the usual methods and `QUERY`, with JSON, text, form-data, URL-encoded and binary bodies.
- **Responses:** status, size, a timing breakdown, headers, cookies, and the body formatted.
- **Collections:** saved requests and folders, one YAML file each, with Postman import and export.
- **Environments:** `{{variables}}` filled in as you send, with import and export in three formats.
- **Scripts and tests:** run before a send and on its response, with the results on the Tests tab.
- **Runner:** run a folder or a whole collection in order, with a live log, the last 50 runs kept, and JSON or JUnit reports.
- **History:** what you sent, for each collection, ready to open again.
- **cURL:** paste a command into the URL bar, or copy any request as one.
- **Keyboard:** a command palette (⌘K or Ctrl K) that runs commands and finds requests and tabs, and ⌘/Ctrl T, W, S and Enter.
- **Settings:** theme, redirects, retries, timeout, TLS verification and cookies.

## Downloads

| System | File |
|---|---|
| macOS 12 or later, Apple silicon (M1 or later) | `…-macos-arm64.zip` |
| Windows 10 or 11, 64-bit | `…-windows-x64.zip` |
| Ubuntu 24.04+ or Debian 13+ | `…-linux-amd64.deb` |
| Fedora | `…-linux-x86_64.rpm` |
| Other 64-bit Linux | `…-linux-x86_64.AppImage` |

These builds are **not signed**, so your system will warn you the first time. The [README](../../blob/main/README.md#install) says how to open them.

## Before you use it

- History leaves out typed tokens, passwords in URLs and values with secret names, but keeps the rest of a URL, and JSON and text bodies, as you typed them.
- **Environment values are stored as plain text**, API keys included. A secret variable is left out of an export, but every other value is in it.
- A script an imported collection brings can change an environment, such as a base URL. Read it first; the Tests tab lists what it changed.
- Scripts that use `wa.*` do not run in Postman.
- An AppImage run on its own is not added to your applications, so Linux shows its ID (`com.wayfare.app`) and a generic icon. Use the `.deb` or `.rpm` to avoid that.
- There is no automatic update yet: watch the repository's releases for the next beta.

## Report a problem

Open a [bug report](../../issues/new?template=bug.yml). It asks for your Wayfare version (Settings → About) and your system.
