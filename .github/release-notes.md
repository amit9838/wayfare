The fifth alpha of Wayfare, a desktop API client for macOS, Windows and Linux. It is an early test build: expect rough edges.

## Highlights

- **Search open tabs:** type `/tabs` in the command palette to jump to one, or `/req` to find a saved request. A plain search finds commands.
- **Request tabs:** the selected tab stays in view when there are more than fit.
- **Loading states:** Collections, History and Run history show when they are still loading.
- **Safer history:** the values of headers, query parameters and form fields with secret names, such as `api_key` or `X-Access-Token`, are left out.
- **Large uploads:** files over 100 MB are refused before they are read.

## Fixes

- Requests sent at the same time no longer overwrite each other's environment changes.
- Cancelling a request stops its script at once, and saves nothing the script changed.
- A collection's history and runs now stay with it when it is renamed, and are cleared when it is deleted.
- Duplicating a tab copies its scripts.
- A failure to pause, resume or stop a run is now reported.
- Closing a runner tab that is already gone no longer closes another.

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

If you have an earlier `.deb` installed, remove it first (`sudo apt remove wayfare`), as the package version is the same.

| System | File |
|---|---|
| macOS 12 or later (Intel and Apple silicon) | `…-macos-universal.zip` |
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

Please report problems in the repository's [issues](../../issues), with your system and its version.
