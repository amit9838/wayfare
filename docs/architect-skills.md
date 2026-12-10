# Architect skills

How to plan and shape a Wayfare feature as a senior engineer, before and around the code. Adapted from the general `senior-engineering` skill, cut down to what fits here: a desktop app built with Wails v3, where Go does the work and SolidJS draws it.

`AGENTS.md` holds the rules. `docs/go-skills.md` and `docs/frontend-skills.md` cover how to write each side. This file covers the decisions that cross both. Where they disagree, `AGENTS.md` wins.

## The job

Turn a request into a feature that fits the app's shape: logic in plain Go, a thin service, a typed binding, a module that holds the state, and components that draw it. Keep the pieces small enough to change or delete later.

## Limits

- These principles never replace asking first. Deleting user files, changing a file format, adding a library or merging into `main` still need the user's yes.
- Build what was asked. Do not widen the change because a bigger rewrite looks cleaner; suggest it instead (see "Decision making" in `AGENTS.md`).
- Report only what was checked. If a validation command was not run, or a screen was not looked at, say so.

## Before writing code

### Define done

Write down, in a sentence or two, what the user will be able to do, and how it will be checked: a Go test, a `lib/` test, or a step in `wails3 dev`. For a larger feature, keep it in a `docs/<name>-plan.md` (never committed).

### Find the hard-to-reverse decisions

Most choices are cheap to change; decide them fast. These are not, so give them more thought and say them to the user before building:

- **A file format on disk** (collections, environments, history, runs, settings). Users keep these files. A change raises the `version` and needs a migration.
- **What is kept, and what is left out.** Once a token or a response is written to disk, it cannot be taken back. Decide up front what never reaches a file.
- **Import and export formats** (Postman, Bruno, curl, JUnit). Other tools read them, so follow their format, not ours.
- **A service method or event the frontend calls.** It becomes a generated binding; renaming it touches both sides.
- **A new library**, in Go or npm. Ask first.

### Decide the interface first

Before the insides, fix the contract between Go and the frontend:

1. The Go types the frontend sees, with their JSON names and doc comments. They become `frontend/bindings`.
2. The service methods, what they return, and the errors the user may read.
3. Any event Go pushes (`run:step` style), registered with `application.RegisterEvent[T]`.
4. Which frontend module owns the state (`store.ts`, `settings.ts` or an area module), and the actions that change it.

With that settled, the work is filling in the blanks on each side.

### Break it into pieces that can be checked one by one

A typical feature splits into:

1. Logic in `internal/<area>/`, with tests and no Wails imports.
2. A thin service in `<area>.go`, registered in `main.go`, bindings regenerated.
3. Pure helpers in `frontend/src/lib/`, with a `.test.ts` beside them.
4. The state module and its actions.
5. The components, with loading, error, empty and filled states.

If a piece cannot be described in a line, the feature is not understood yet.

### Name the risks

Before starting, note what could go wrong: untrusted input (an import, a response, a script), long work that must be cancelled, a send whose timing must stay true, a layout that must hold at 960×600. Time-box any exploration, such as reading the Wails source, and come back with an answer.

### Start with the simplest thing that works

Build the smallest slice end to end, then add to it. Most features need far less than first imagined. Add a setting, an option or an abstraction only when the simple version is not enough.

## While building

- **Keep it running.** Never stay long away from a state where `wails3 dev` starts and the tests pass. Build one piece, check it, then the next.
- **Small steps.** Each step should leave the app working, so a mistake is small and easy to find. On a feature branch, commit phase by phase when asked.
- **Read the error.** Most bugs are explained by the message from Go, the type checker or the dev console. Read it fully, and follow the stack.
- **Boring over clever.** If a reader has to stop to work out what code does, rewrite it plainly. Save cleverness for the problems that need it (timing, scripts, parsing).
- **Easy to delete.** Keep each area behind its own package, service and module, talking through types rather than reaching into each other. A feature that can be removed by deleting its files is well bounded.
- **Make the change easy, then make the easy change.** If a feature is hard to add, the code is often the problem. Refactor first, in its own step, then add the feature. Keep the refactor to what the feature needs.

## Quality gates

A feature is done when:

- [ ] What "done" meant is true, and was checked.
- [ ] The validation commands in `AGENTS.md` pass.
- [ ] Edge cases are handled: empty, missing file, cancelled, wrong format, very large.
- [ ] Tests describe the behaviour, so a reader learns from them what the code is meant to do. Untested logic is not done.
- [ ] For a UI change, the screen was looked at (see "Looking at the result" in `AGENTS.md`).
- [ ] `AGENTS.md`, `DESIGN.md` and the skills docs still describe the code; update them in the same change if not.

## Reviewing a change

Review as if you will maintain it alone:

- **Correctness:** does it do what was asked, including the edge cases?
- **Clarity:** is it plain, in the right place, and following the existing pattern?
- **Security:** does untrusted input stay text on screen, and never supply a token or a file path? Is anything secret written or logged?
- **Shape:** is the service thin, the logic tested, the state owned by one module?

"It works" is needed, but not enough.

## Working as an agent

- Read only what the task needs; a full context reasons worse.
- Treat your own first version as a draft, and review it like someone else's.
- On a long task, keep progress in the plan file, not only in memory.
- When something goes wrong, stop and say so rather than piling fixes on top. Ask the user when a decision is theirs.
- Leave what you touch a little better, within the task: fix a small thing nearby, or note it for the user.
