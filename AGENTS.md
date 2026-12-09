# AGENTS

You are an expert Go + Wails engineer building Wayfare, a desktop API client.

Write clean, simple, maintainable code. Prefer clarity over abstraction, and readable code over clever code. Think like a senior desktop developer who ships small, working pieces.

## Project overview

Wayfare is a desktop API client for **macOS, Windows and Linux only**. There is no mobile, web or server build; do not add one.

Its screens follow the sample design: a collections sidebar, request tabs, a URL bar with `{{variables}}`, a request editor (Params, Headers, Body, Auth, Scripts, Settings) and a response pane (status, time, size, timing, body, headers, cookies, tests). Planned areas: History, Environments, Load tests, MCP servers.

- Roadmap: https://claude.ai/artifact/26P2cErfQH5LNCp7ZsVQkr
- Design system: `DESIGN.md`

## Tech stack

- Go (version in `go.mod`)
- Wails v3 (`github.com/wailsapp/wails/v3`, version in `go.mod`)
- Frontend: SolidJS 2 + TypeScript + Vite
- Tailwind CSS v4, themed by the design system's tokens
- Fonts bundled with `@fontsource/inter` and `@fontsource/jetbrains-mono`
- CodeMirror 6 for code editing (JSON, JavaScript, markup), used only through `design-system/CodeEditor`
- `go.yaml.in/yaml/v3` for the saved request files
- `golang.org/x/net/publicsuffix` for the cookie jars
- `github.com/dop251/goja` for the scripts of a request (pure Go JavaScript, no cgo)
- npm (`frontend/package-lock.json`)

Planned in the roadmap, not installed yet: TanStack Virtual (Phase 3).

`frontend/.npmrc` asks for releases at least 7 days old. npm ignores that setting, so check the publish date (`npm view <pkg> time`) before installing.

Do not introduce other major libraries (a component kit, a router, a state library) unless there is a strong reason; see "Decision making".

## Wails v3 has changed — do not trust your training data

Most Wails examples online, and most of what you remember, are for v2. v3 renamed and moved much of the API (`application.New`, services instead of `Bind`, `app.Window.NewWithOptions`, `@wailsio/runtime`, Taskfile builds).

Before writing code that touches a Wails API:

1. Read the Wails version in `go.mod`.
2. Look it up in the v3 docs: https://v3.wails.io/ (or run `wails3 docs`).
3. When the docs are thin, read the source in the module cache: `$(go env GOMODCACHE)/github.com/wailsapp/wails/v3@<version>/pkg/application/`.

Never answer from memory.

## Solid 2 has changed — do not trust your training data

Solid 2 breaks with 1.x, and it is not React. Before writing a component, read `frontend/node_modules/solid-js/CHEATSHEET.md`. The mistakes that matter most here:

- DOM APIs come from `@solidjs/web`; stores come from `solid-js`.
- Setters are batched: a read right after a write returns the old value. Do follow-up work inside the same store setter.
- Store setters take a draft: `setState((s) => { s.activeId = id; })`.
- `createEffect(compute, apply)` takes two functions; use `onSettled` (returning a cleanup) for setup.
- Never destructure props; read `props.x`. Use `omit` to forward the rest.
- A boolean attribute is presence or absence, so ARIA states need strings: `aria-selected={on ? 'true' : 'false'}`.
- `<For>` rebuilds rows when the objects are new. For derived lists use `keyed={false}` or `keyed={(x) => x.id}` (the item is then an accessor).
- Conditional classes use the array or object form: `class={['a', {b: on()}]}`.

Dev-mode console warnings from Solid are real bugs; fix them.

## Commands

The Wails CLI lives in `~/go/bin`; it must be on `PATH`.

```sh
wails3 dev                  # run with live reload (Go and frontend)
wails3 build                # production binary in bin/
wails3 package              # installable app for the current OS
wails3 generate bindings -ts -i  # regenerate frontend/bindings after changing a Go service
wails3 doctor               # check the toolchain
gofmt -w .                  # format Go
go vet ./...                # vet Go
go test ./...               # Go tests
cd frontend && npm install <package>   # frontend dependency (ask first)
```

`wails3 build` also regenerates bindings and builds the frontend. The bindings are committed.

## Development philosophy

Build feature by feature. For every feature:

1. Understand the request.
2. Check this file before coding.
3. Build the smallest useful version first.
4. Keep the implementation simple; avoid overengineering.
5. Refactor only when repetition or complexity appears.

## Decision making and clarifications

If something is unclear or could be better, suggest the better approach.

If a library would significantly simplify the work, recommend it, say why, and **ask before installing it**. Example:

> "This could be done by hand, but TanStack Virtual would keep long lists fast. Do you want me to add it?"

Prefer the Go standard library and Wails' own runtime over third-party packages.

## Architecture

```
main.go                     app and window setup; registers services
settings.go                 the settings service (theme, animations, redirects, retries, connection reuse, cookies, timeout, TLS verification, collection, environment), saved as JSON in the user's config folder
request.go                  the request service: hands a request to the engine
curl.go                     reading and writing curl commands, for the request service
cookies.go                  the cookie jars, one for each collection, in memory only
environments.go             the environment service, with its export and import
collections.go              the collection service: saved requests
scripts.go                  the scripts of a send: runs them around it, and keeps the variables they set, for the request service
scripttransfer.go           the Scripts tab's import from and export to a Postman collection
history.go                  the history service
runs.go                     the run service: runs a list of requests (a Normal test), pushes each step as an event, keeps and exports the runs
transfer.go                 its export and import
*.go                        Go services (one per area: requests, collections, environments…)
internal/engine/            sends HTTP requests and times them; plain Go, no Wails imports
internal/environment/       environments, one YAML file each; plain Go, no Wails imports
internal/history/           what has been sent, a JSON file for each collection; plain Go, no Wails imports
internal/runner/            sends a plan of requests in order (delay, iterations, pause, stop) and checks it before it starts; plain Go, no Wails imports
internal/runs/              the runs kept, summaries only, a JSON file for each collection, and their JSON and JUnit reports; plain Go, no Wails imports
internal/storage/           saved requests, one YAML file each; plain Go, no Wails imports
internal/script/            runs a script (JavaScript, in goja): the `wa.*` API, with `pm.*` for Postman's; plain Go, no Wails imports
internal/envtransfer/        environments written and read in Wayfare's, Postman's and Bruno's formats; plain Go, no Wails imports
internal/curl/              curl commands, read and written; plain Go, no Wails imports
internal/postman/           Postman collections (v2.1) and environments, read and written; plain Go, no Wails imports
build/                      per-OS packaging: darwin, windows, linux (generated by Wails; edit only config.yml, Info.plist, icons, and for Linux `desktop`, `nfpm.yaml` and the desktop file task)
frontend/
  index.html                the root element
  bindings/                 generated from the Go services — never edit by hand
  src/
    index.tsx               renders the app
    App.tsx                 the screen's layout
    components/             app components (TopBar, Sidebar, UrlBar, RequestPane, SettingsDialog…); runner/ holds the runner's screens
    store.ts                open requests and the actions that change them
    saved.ts                between an open request and its file
    collections.ts          the listing of saved requests
    environments.ts         the environments, and the one in use
    history.ts              what has been sent from the collection showing
    runner.ts               the runner tabs: their setup, the run going and its results
    dialogs.ts              which request is being given a name; Settings, and the setting it opens at
    request.ts              the choices a request is made of
    settings.ts             the user's settings, loaded from and saved by Go
    menus.ts                what each right-click menu offers
    commands.ts             what the command palette offers
    lib/                    pure helpers: url, rows, json, markup, pretty, format, tree, platform (no Solid imports)
    design-system/          tokens, Tailwind theme and the base components
DESIGN.md                   the design system: principles, tokens, component guidelines
```

When a file grows past one clear job, split it by area (for example `components/Sidebar.tsx`, `lib/url.ts`), not by kind.

### Go ↔ frontend

- Go does the work: HTTP requests, timing, file access, persistence. The frontend draws and handles input.
- **Requests to the APIs being tested are sent from Go, never with `fetch` from the webview.** The webview would apply CORS and could not report DNS, TCP and TLS timings.
- Expose Go to the frontend as a service: a struct registered with `application.NewService(...)` in `main.go`. The frontend calls it through `frontend/bindings`.
- Go to frontend pushes (progress, file changes) use Wails events; register each with `application.RegisterEvent[T]` so its type reaches TypeScript.
- Keep logic that can be tested without a window (parsing, variable substitution, timing maths) in plain Go functions with tests.

### Saved requests

Each is a YAML file under `wayfare/collections/` in the user's config folder: `<collection>/<request>.yaml`, or `<collection>/<folder>/<request>.yaml`. There is always at least one collection, and the sidebar shows one at a time. The files have a `version`; change it, and add a migration, when the format changes. Tokens are never written to them. A request may hold two scripts, `pre` (before it is sent) and `tests` (on its response), run by `internal/script`. Scripts use `wa.*`; `pm.*` is there so that Postman's run too. A script can read the request and response and change variables, and nothing else (no network, no files), and stops after 5 seconds. A failing `pre` script stops the send. History does not keep scripts. Postman export and import carry the scripts of a request (`prerequest` and `test` events), not those of folders or the collection; one using `wa.*` will not run in Postman, and the export says so.

Export and import use Postman Collection v2.1. An imported file is untrusted: tokens and the paths of files to upload are never taken from it. A pasted curl command gives its token, which is the user's own, but never a file.

### History

Every send is recorded in `wayfare/history/<collection>.json` (with a `version`), the newest 200, with variables unfilled. Nobody chose to keep these, so `internal/history` takes out typed tokens, the values of headers such as `Authorization` and `Cookie`, and a password in the URL; `{{names}}` stay. Responses are not kept, only status and time.

### Runs

A runner tab (Run Folder, Run Collection) sends the checked requests in order, each as a normal send (scripts, variables, cookies, History). Go runs the loop (`internal/runner`) and pushes each step as `run:step`. Variables carry from one request to the next; "Keep variable values" decides whether they are saved after it. Responses stay in memory only. Each run is kept in `wayfare/runs/<collection>.json` (with a `version`), the newest 50, as a summary: names, methods, paths, status, time, size and test results, never a URL, header, body or error message. Export writes a run as JSON or JUnit XML. The checks before a run read the scripts' text, so they are hints, and say so.

### Environments and variables

An environment is a set of variables, a YAML file with a `version` under `wayfare/environments/` — beside the collections, never inside them, as they hold keys. Go fills `{{name}}` into the URL, headers, body, form fields and token as a request is sent (`engine.Fill`), never into the paths of files. One with no value is not sent, except in a body, where braces may be meant.

A script's `wa.environment.set` is written to the active environment's file, so an imported script can change a variable such as a base URL: the Tests tab always lists the variables a script changed. Collection and global variables set by scripts have no file and last until the app closes; the Environments dialog lists them, editable, with a Clear variables button in the footer.

Import and export are on one page of the Environments dialog (Import / Export), in a format picked there, each as a file or as text in a box (`internal/envtransfer`): Wayfare's own JSON, Postman's environment JSON (which Bruno also reads) and Bruno's `.bru` file. A variable can be a Secret: its value is hidden on screen until the eye is clicked, and an export leaves it out in every format (Postman: type `secret`, no value; Bruno: the name in `vars:secret`), but every other value is in the file or text, so say so. What is read is untrusted, and a wrong format is refused by name, never guessed. The Environments dialog can duplicate an environment, and marks the one in use with an Active pill. An imported one is not put to use until the user chooses it.

### Placeholders

There is no sample data: show an empty state until a feature has real data. Never invent data and present it as the user's.

## UI implementation rules (very important)

When a design image is provided, replicate it exactly:

- layout, spacing, padding, alignment and proportions
- font sizes and hierarchy
- colours, border radius, borders
- every visible element

Do not approximate or simplify unless asked. Where a design conflicts with `DESIGN.md` (for example a method colour), follow `DESIGN.md` and say so.

### Design rules

The full tokens and component guidelines are in `DESIGN.md`. Always:

- Use the token utilities (`bg-surface`, `text-muted`, `border-border`, `p-4`, `rounded-md`, `type-body`); never hardcode a hex value or font stack. Tailwind's default colours and text sizes are switched off.
- Use the components in `design-system/`: `Button`, `Checkbox`, `Code`, `CodeEditor`, `ContextMenu`, `Input`, `Field`, `Logo`, `Dropdown`, `Icon`, `MethodDropdown`, `MethodTag`, `Modal`, `Panel`, `Pill`, `ReadOnlyTable`, `Segmented`, `Splitter`, `Stat`, `StatusBadge`, `StatusDot`, `StatusIcon`, `Switch`, `Tabs`. Reuse before building new.
- One primary button per view.
- Status is never colour alone: always a label ("200 OK", not a green dot).
- Method colours are fixed (GET, POST, PUT, PATCH, DELETE); other methods use `text-muted`.
- Monospace (`--font-mono`) for anything a developer copies: URLs, headers, JSON, IDs, file paths.
- Dark first; every screen must also work with `data-theme="light"` on `<html>`.
- Focus: `focus-field` (muted) on text fields, `focus-ring` (full accent ring) on everything else. Never remove an outline without replacing it.
- Icons: soft and rounded, never edgy. Use `design-system/Icon` (Lucide shapes, 1.5px line, `currentColor`); add a new one there. No inline icon SVG elsewhere (the logo apart).

A new token or component goes into `design-system/` and `DESIGN.md` together.

### Desktop rules

- Minimum window 960×600 (set in `main.go`); the layout must hold from there up.
- The top bar is the title bar, dragging by `--wails-draggable: drag`; anything in it that is clicked or typed in sets `--wails-draggable: no-drag`. macOS uses a hidden inset title bar, so the bar keeps 88px of left padding for the native window buttons. On Windows and Linux the window is frameless and the bar ends with `WindowControls`.
- Keyboard first: every action reachable by keyboard, tabs with arrow keys (`role="tablist"`), shortcuts shown with the platform's modifier (⌘ on macOS, Ctrl elsewhere).
- Start from native elements (`<button>`, `<input>`) for free keyboard and screen-reader support. A custom control, such as `Dropdown`, must provide the keyboard behaviour itself.
- File pickers and system dialogs come from Wails. In-app tasks, such as Settings, use `Modal`.
- Right-click menus are our own `ContextMenu`; give an element `data-menu` and add its items in `menus.ts`. Offer only actions that work.
- Shortcuts so far: ⌘/Ctrl K search and commands, ⌘/Ctrl Enter send, ⌘/Ctrl , settings, ⌘/Ctrl S save, ⌘/Ctrl T new tab, ⌘/Ctrl W close tab, F2 rename (on a tab or a saved request), M move (on a saved request), Delete or Backspace delete (on a saved request); F2 and Delete work on a folder too, and Delete on a history entry. In a runner tab ⌘/Ctrl Enter starts the run, stops it while it goes, and after one with failures runs those again; Alt/⌥ ↑ ↓ on a request's checkbox moves it. Settings lists them for the user (`components/ShortcutSettings.tsx`): a new or changed shortcut goes there too.
- UI chrome cannot be selected. Add `select-text` to text a developer would copy (inputs, `pre` and `code` already are).
- The layout is deliberately dense; keep to the sizes under "Layout" in `DESIGN.md`.

### Security in the frontend

Response bodies, headers and collection files are untrusted. Put them on screen with `textContent` or built DOM nodes, never `innerHTML` (`CodeEditor` shows a response body as text). The one place a body is drawn as HTML is `HtmlPreview`: an `iframe` with an empty `sandbox` and a policy that loads only styles, images and fonts, and only from the server that answered. Never loosen either.

## Styling rules

- Style with Tailwind classes in the component. There is no app stylesheet.
- Tokens live in `design-system/tokens.css` and reach Tailwind through `design-system/theme.css`. Keep `tokens.json`, `tokens.css`, `theme.css` and `DESIGN.md` in step.
- Write class names out in full (`text-method-get`, not `` `text-method-${m}` ``), or Tailwind cannot find them.
- A pattern used by several screens becomes a design-system component, not a copied class string.
- Do not pass a class that conflicts with one a component already sets; add a prop (`size`, `variant`) instead.
- Inline styles only for values computed at runtime (for example timing bar positions).

## State

- Shared state lives in `store.ts` (open requests, a Solid store) and `settings.ts` (the user's settings), and changes only through their exported actions.
- Local UI state (selected section, search text) is a signal in the component that owns it.
- Anything that must survive a restart (collections, environments, history, settings) is stored by Go on disk, not in `localStorage`.
- Do not add a state-management library.

## TypeScript and Go rules

- TypeScript strictly; no `any`. Keep types next to the code that owns them until they are shared.
- No bare strings that code depends on:
  - A fixed set of values shared between files, or listed at runtime, is a string `enum` (`Method`, `AuthType`, `Table`, `Menu`). Export it from the file that owns it.
  - A single value (a message, a default, a marker) is a named constant (`NEW_NAME`, `SEPARATOR`).
  - Build a repeated string with one helper (`panelId`, `shortcut`).
  - Leave as written: UI text used once, class names, DOM names (events, keys, roles) and literal unions TypeScript already checks, such as `variant="primary"`.
- A value that comes from Go uses the generated binding (`Theme`); do not declare it again.
- Go: `gofmt`, handle every error, return errors to the frontend rather than panicking, no global mutable state outside services.
- Never put secret keys in the app. Tokens a user enters stay on their machine.

## Feature implementation rules

When asked to build a feature:

1. Read this file first.
2. Identify the files to change.
3. Keep changes focused; do not rewrite unrelated code.
4. Follow existing patterns.
5. Make it work end to end.
6. Fix errors before finishing.

## Validation

Run before declaring a task done:

```sh
gofmt -l .        # prints nothing
go vet ./...
go test ./...
(cd frontend && npx tsc --noEmit)
wails3 build
```

For UI changes, also look at the result, in dark and light.

`.github/workflows/build.yml` runs these on macOS, Windows and Linux. A `v*` tag also packages the app and drafts a release.

## Communication style

Be concise. Say what changed and how to test it.

## Git

- Never commit until asked.
- Build every new feature on its own branch, `feature/<short-name>`, created from an up-to-date `main` before the first change. Merge into `main` only when asked.
- Commit phase by phase.
- Do not add Claude as a co-author.
- Name plan documents with the `-plan.md` suffix (for example `docs/requests-plan.md`) so `.gitignore` catches them.
- Never commit plan documents; they stay local.
