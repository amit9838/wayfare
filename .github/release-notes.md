The third alpha of Wayfare, a desktop API client for macOS, Windows and Linux. It is an early test build: expect rough edges.

## Changed since alpha.2

- **Scripts:** each request has a Before request script and an After response script, written on the Scripts tab, which has a guide. They use `wa.*`, and Postman's `pm.*` and Chai-style assertions work too. A script can read the request and response and change variables, and nothing else. It stops after 5 seconds.
- **Tests tab:** each script that ran is a section that folds, with its tests, a summary such as "5 passed, 1 failed" and its run time. The count on the tab is green when all passed, orange when some failed and red when none passed.
- **Variables:** environment, collection and global variables, which scripts can set. A script's change to an environment is saved to it, and the Tests tab lists what a script changed.
- **Environments:** the dialog is redesigned, with secret variables, duplicate, and an Active mark. Import and export are on one page, in Wayfare's, Postman's or Bruno's format.
- **Postman:** a request's scripts go in and out with its collection.
- **Timing:** the body data is part of the timing chart.
- **Sidebar:** the Collections and History tabs swap their backgrounds when active.

If you installed an earlier alpha's `.deb`, remove it first (`sudo apt remove wayfare`): they all carry the same package version.

## What's in it

- **Requests:** all the usual methods and `QUERY`, with JSON, text, form-data, URL-encoded and binary bodies.
- **Responses:** status, size, a timing breakdown, headers, cookies, and the body formatted.
- **Collections:** saved requests and folders, one YAML file each, with Postman import and export.
- **Environments:** `{{variables}}` filled in as you send, with import and export in three formats.
- **Scripts and tests:** run before a send and on its response, with the results on the Tests tab.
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

- History leaves out typed tokens and headers such as `Authorization`, but keeps URLs and request bodies as you typed them.
- **Environment values are stored as plain text**, API keys included. A secret variable is left out of an export, but every other value is in it.
- A script an imported collection brings can change an environment, such as a base URL. Read it first; the Tests tab lists what it changed.
- Scripts that use `wa.*` do not run in Postman.
- An AppImage run on its own is not added to your applications, so Linux shows its ID (`com.wayfare.app`) and a generic icon. Use the `.deb` or `.rpm` to avoid that.

Please report problems in the repository's [issues](../../issues), with your system and its version.
