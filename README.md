# Wayfare

A desktop API client for macOS, Windows and Linux, built with Go and [Wails v3](https://v3.wails.io/).

## Develop

Needs Go, Node and the Wails CLI (`go install github.com/wailsapp/wails/v3/cmd/wails3@v3.1.0`).

```sh
wails3 dev      # run with live reload
wails3 build    # binary in bin/
wails3 package  # installable app for the current OS
```

## Layout

- `main.go`: app and window setup
- `frontend/src/`: SolidJS interface styled with Tailwind; `sample.ts` holds the placeholder data
- `frontend/src/design-system/`: tokens, Tailwind theme and components, documented in `DESIGN.md`
- `build/`: per-OS packaging for `darwin`, `windows` and `linux`
