# Wayfare

A desktop API client for macOS, Windows and Linux, built with Go and [Wails v3](https://v3.wails.io/).

## Status

Early development. The request screen is in place: collections sidebar of saved requests, request tabs, URL bar and parameter editor, response pane, resizable panes, right-click menus, and a Settings dialog with a saved light or dark theme.

Request bodies are JSON or raw text (in a code editor that checks and formats JSON), URL encoded, form-data with files, or a single binary file. Requests can be sent and cancelled, showing status, time, size, timing, headers and body, with JSON indented and foldable. `{{variables}}` are not filled in yet, so a request containing one is refused. Requests are kept in collections, which the sidebar switches between, and can be saved into folders, and requests and folders renamed and deleted (requests also moved), and closing a tab with unsaved work asks first; each is a YAML file under `wayfare/collections/` in your config folder. Bearer tokens are never written to these files. A collection can be exported to, and imported from, a Postman Collection v2.1 file.

## Develop

Needs Go, Node and the Wails CLI (`go install github.com/wailsapp/wails/v3/cmd/wails3@v3.1.0`).

```sh
wails3 dev      # run with live reload
wails3 build    # binary in bin/
wails3 package  # installable app for the current OS
go test ./...   # Go tests
```

## Layout

- `main.go`: app and window setup
- `settings.go`: saves the user's settings
- `request.go`: lets the interface send a request through the engine
- `collections.go`, `internal/storage/`: keep saved requests as YAML files
- `transfer.go`, `internal/postman/`: export and import Postman collections
- `internal/engine/`: sends HTTP requests and times them (plain Go, no Wails)
- `frontend/src/`: SolidJS interface styled with Tailwind
- `frontend/src/design-system/`: tokens, Tailwind theme and components, documented in `DESIGN.md`
- `build/`: per-OS packaging for `darwin`, `windows` and `linux`

Project conventions are in `AGENTS.md`.

## License

[GNU General Public License v3.0](LICENSE) or any later version (`GPL-3.0-or-later`).
