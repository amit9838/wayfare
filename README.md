# Wayfare

A desktop API client for macOS, Windows and Linux, built with Go and [Wails v3](https://v3.wails.io/).

## Status

Early development. The request screen is in place: collections sidebar, request tabs, URL bar and parameter editor, response pane, resizable panes, right-click menus, and a Settings dialog with a saved light or dark theme.

**Requests are not sent yet.** The collections and the response on screen are placeholder data, and edits to requests are not saved.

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
- `internal/engine/`: sends HTTP requests and times them (the Send button does not use it yet)
- `frontend/src/`: SolidJS interface styled with Tailwind; `sample.ts` holds the placeholder data
- `frontend/src/design-system/`: tokens, Tailwind theme and components, documented in `DESIGN.md`
- `build/`: per-OS packaging for `darwin`, `windows` and `linux`

Project conventions are in `AGENTS.md`.

## License

[GNU General Public License v3.0](LICENSE) or any later version (`GPL-3.0-or-later`).
