import {createEffect, createSignal, For, onSettled, Show} from "solid-js";
import {Button, Checkbox, Dropdown, Field, Input, MethodTag, Panel, Pill, StatusIcon, Switch} from "../../design-system";
import {environmentChanges, environments} from "../../environments";
import {shortcut} from "../../lib/platform";
import {checkAll, checkRow, checkRun, runsCleared, moveRow, PLAY_ICON, runnerName, setRunOption, startRun, type RunCheck, type Runner} from "../../runner";
import {COLLECTIONS_ICON} from "../Sidebar";
import {RunService} from "../../../bindings/wayfare";
import type {Run} from "../../../bindings/wayfare/internal/runs";
import {dayOf} from "../../lib/format";

const NO_ENVIRONMENT = 'No environment';
// How far a press must move before it is a drag and not a click.
const DRAG_START = 4;
// The variable pills a row shows before it sums up the rest.
const MAX_PILLS = 3;
// Dragging this close to the list's top or bottom edge scrolls it.
const SCROLL_EDGE = 32;
const SCROLL_STEP = 12;

// a folder, as the sidebar draws one
const FOLDER_ICON = 'M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z';

const clock = (at: number) => new Date(at).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});

const card = 'rounded-md border border-border bg-surface';
const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;

// two columns of three dots
const GRIP = [6, 12, 18].flatMap((y) => [[9, y], [15, y]]);

/**
 * The list of requests, to tick and to put in order: by dragging a row, or with
 * Alt and the arrow keys on its checkbox.
 */
function RunList(props: {runner: Runner; check?: RunCheck}) {
    let list!: HTMLOListElement;
    // where a press started, until it becomes a drag or ends
    let press: {index: number; y: number; pointer: number; row: HTMLElement} | undefined;
    // a drag has just ended: the click that follows it must not tick the row
    let dragged = false;
    /** The row being dragged, and the gap it would land in: 0 is above the first row. */
    const [drag, setDrag] = createSignal<{from: number; slot: number}>();
    const [said, setSaid] = createSignal('');

    const rows = () => Array.from(list.children) as HTMLElement[];
    const slotAt = (y: number) => rows().filter((row) => row.getBoundingClientRect().top + row.offsetHeight / 2 < y).length;
    // the slots either side of the row change nothing
    const moves = (d: {from: number; slot: number}) => d.slot !== d.from && d.slot !== d.from + 1;
    const lineAt = (slot: number) => {
        const all = rows();
        const row = all[Math.min(slot, all.length - 1)];
        return slot < all.length ? row.offsetTop : row.offsetTop + row.offsetHeight;
    };

    const end = (drop: boolean) => {
        const d = drag();
        if (press?.row.hasPointerCapture(press.pointer)) press.row.releasePointerCapture(press.pointer);
        press = undefined;
        setDrag(undefined);
        if (!d) return;
        dragged = true;
        if (drop && moves(d)) move(d.from, d.slot > d.from ? d.slot - 1 : d.slot, false);
    };

    const move = (from: number, to: number, keepFocus: boolean) => {
        const row = props.runner.rows[from];
        moveRow(props.runner.id, from, to);
        setSaid(`${row.name}, moved to ${to + 1} of ${props.runner.rows.length}`);
        // a moved element loses the focus
        if (keepFocus) requestAnimationFrame(() => rows()[to]?.querySelector('input')?.focus());
    };

    onSettled(() => {
        const cancel = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || !drag()) return;
            e.preventDefault();
            e.stopPropagation();
            end(false);
        };
        document.addEventListener('keydown', cancel, true);
        return () => document.removeEventListener('keydown', cancel, true);
    });

    return (
        <div class="relative">
            <ol ref={list} class={['flex flex-col', {'cursor-grabbing': !!drag()}]} aria-label="Requests to run">
                <For each={props.runner.rows} keyed={(row) => row.path}>
                    {(row, index) => (
                        <li
                            class={[
                                'flex min-h-[44px] touch-none items-center gap-3 border-b border-border px-4 py-1.5 last:border-b-0 hover:bg-selected/40',
                                drag() ? {'opacity-45': drag()!.from === index()} : 'cursor-grab',
                            ]}
                            onPointerDown={(e) => {
                                // the checkbox is clicked, not dragged
                                if (e.button !== 0 || (e.target as Element).closest('input')) return;
                                press = {index: index(), y: e.clientY, pointer: e.pointerId, row: e.currentTarget};
                            }}
                            onPointerMove={(e) => {
                                if (!press) return;
                                if (!drag()) {
                                    if (Math.abs(e.clientY - press.y) < DRAG_START) return;
                                    press.row.setPointerCapture(press.pointer);
                                }
                                // near an edge of the scrolling list, bring more rows into view
                                const box = list.closest<HTMLElement>('[data-scrolls]');
                                if (box) {
                                    const edge = box.getBoundingClientRect();
                                    if (e.clientY < edge.top + SCROLL_EDGE) box.scrollTop -= SCROLL_STEP;
                                    else if (e.clientY > edge.bottom - SCROLL_EDGE) box.scrollTop += SCROLL_STEP;
                                }
                                setDrag({from: press.index, slot: slotAt(e.clientY)});
                            }}
                            onPointerUp={() => end(true)}
                            onPointerCancel={() => end(false)}
                            onClick={(e) => {
                                if (dragged) {
                                    dragged = false;
                                    return;
                                }
                                // the whole row ticks its box
                                if (!(e.target as Element).closest('input')) checkRow(props.runner.id, index(), !row().on);
                            }}
                        >
                            <svg class="size-3.5 flex-none text-faint" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <For each={GRIP}>{([cx, cy]) => <circle cx={cx} cy={cy} r="1.6"/>}</For>
                            </svg>
                            <span class="w-5 flex-none type-code-sm text-faint">{index() + 1}</span>
                            <Checkbox
                                checked={row().on}
                                aria-label={`Run ${row().name}`}
                                aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                                onChange={(e) => checkRow(props.runner.id, index(), e.currentTarget.checked)}
                                onKeyDown={(e) => {
                                    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
                                    e.preventDefault();
                                    const to = index() + (e.key === 'ArrowUp' ? -1 : 1);
                                    if (to >= 0 && to < props.runner.rows.length) move(index(), to, true);
                                }}
                            />
                            <MethodTag method={row().method} class="w-[52px] flex-none"/>
                            <span class="flex min-w-0 flex-1 flex-col">
                                <span class={['truncate type-body-strong', {'text-muted': !row().on}]}>{row().name}</span>
                                <span class="truncate type-code-sm text-faint">{row().url}</span>
                            </span>
                            <Show when={row().on}>
                                <VariablePills path={row().path} check={props.check}/>
                            </Show>
                            <span class="w-14 flex-none text-right type-small text-faint">{plural(row().tests, 'test')}</span>
                        </li>
                    )}
                </For>
            </ol>
            <Show when={drag() && moves(drag()!)}>
                <div class="pointer-events-none absolute right-2 left-2 h-0.5 -translate-y-px rounded-full bg-accent" style={{top: `${lineAt(drag()!.slot)}px`}} aria-hidden="true"/>
            </Show>
            <p class="sr-only" aria-live="polite">{said()}</p>
        </div>
    );
}

function RunSettings(props: {runner: Runner}) {
    const r = () => props.runner;
    const environmentName = () => environments().find((e) => e.id === r().environment)?.name ?? NO_ENVIRONMENT;
    const number = (text: string, min: number, max: number, fallback: number) => {
        const n = Math.trunc(Number(text));
        return Number.isFinite(n) && text.trim() !== '' ? Math.min(max, Math.max(min, n)) : fallback;
    };
    const toggles = [
        {key: 'stopOnFailure', label: 'Stop on first failure', on: 'Requests after a failure are not sent', off: 'Keeps going, so one run shows every failure'},
        {key: 'keepVariables', label: 'Keep variable values', on: 'What scripts set is saved after the run', off: 'Later requests see what scripts set; nothing is saved'},
        {key: 'keepResponses', label: 'Keep responses', on: 'Bodies and headers are kept to look at afterwards', off: 'Only status, time and size are kept'},
    ] as const;

    return (
        <div class="flex flex-col gap-4 p-4">
            <div class="grid grid-cols-3 gap-3">
                <Field label="Environment">
                    <Dropdown
                        label="Environment"
                        value={environmentName()}
                        options={[{value: NO_ENVIRONMENT}, ...environments().map((e) => ({value: e.name}))]}
                        onChange={(name) => setRunOption(r().id, 'environment', environments().find((e) => e.name === name)?.id ?? '')}
                    />
                </Field>
                <Field label="Iterations">
                    <Input
                        type="number"
                        min="1"
                        max="1000"
                        value={String(r().iterations)}
                        onChange={(e) => {
                            const n = number(e.currentTarget.value, 1, 1000, r().iterations);
                            e.currentTarget.value = String(n);
                            setRunOption(r().id, 'iterations', n);
                        }}
                    />
                </Field>
                <Field label="Delay (ms)">
                    <Input
                        type="number"
                        min="0"
                        step="50"
                        value={String(r().delay)}
                        onChange={(e) => {
                            const n = number(e.currentTarget.value, 0, 3_600_000, r().delay);
                            e.currentTarget.value = String(n);
                            setRunOption(r().id, 'delay', n);
                        }}
                    />
                </Field>
            </div>
            <div class="flex flex-col gap-3 border-t border-border pt-4">
                <For each={toggles}>
                    {(toggle) => (
                        <label class="flex cursor-pointer items-start gap-3">
                            <Switch class="mt-px flex-none" checked={r()[toggle.key]} onChange={(e) => setRunOption(r().id, toggle.key, e.currentTarget.checked)}/>
                            <span class="flex flex-col">
                                <span>{toggle.label}</span>
                                <span class="type-small text-faint">{r()[toggle.key] ? toggle.on : toggle.off}</span>
                            </span>
                        </label>
                    )}
                </For>
            </div>
        </div>
    );
}

/**
 * What a request hands on to later ones, and what it takes from earlier ones:
 * only the variables some request of the run sets.
 */
function VariablePills(props: {path: string; check?: RunCheck}) {
    const uses = () => props.check?.uses.get(props.path);
    const handed = () => new Set([...(props.check?.uses.values() ?? [])].flatMap((u) => u.sets ?? []));
    const reads = () => (uses()?.reads ?? []).filter((name) => handed().has(name) && !uses()?.sets?.includes(name));
    const all = () => [...(uses()?.sets ?? []).map((name) => ({name, sets: true})), ...reads().map((name) => ({name, sets: false}))];
    // a few, so a row stays one line; the rest in one pill that names them
    const shown = () => all().slice(0, MAX_PILLS);
    const rest = () => all().slice(MAX_PILLS);
    const said = (v: {name: string; sets: boolean}) => `${v.sets ? 'sets' : 'reads'} ${v.name}`;
    return (
        <span class="flex max-w-[45%] flex-none flex-wrap justify-end gap-1">
            <For each={shown()}>
                {(v) => (
                    <Pill tone={v.sets ? 'muted' : 'outline'} mono title={v.sets ? 'A script of this request sets it' : 'An earlier request sets it'}>
                        <span class="text-faint">{v.sets ? 'sets' : 'reads'}</span>
                        <span class={v.sets ? 'text-foreground' : 'text-muted'}>{v.name}</span>
                    </Pill>
                )}
            </For>
            <Show when={rest().length}>
                <Pill tone="outline" mono title={rest().map(said).join(', ')}>+{rest().length}</Pill>
            </Show>
        </span>
    );
}

/** The checks shown before a run: a tick, or a warning to read before starting. */
function BeforeYouRun(props: {check: RunCheck; foldable: boolean; size: 'fill' | 'part'}) {
    const warnings = () => props.check.findings.filter((f) => !f.ok).length;
    return (
        <Panel
            id="run-checks"
            title="Before you run"
            size={props.size}
            foldable={props.foldable}
            actions={<span class={['type-small', warnings() ? 'text-warning' : 'text-faint']}>{warnings() ? plural(warnings(), 'warning') : 'No warnings'}</span>}
        >
                <ul class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 py-3">
                    <For each={props.check.findings} keyed={false}>
                        {(finding) => (
                            <li class="flex items-start gap-2">
                                <span class="mt-0.5 flex"><StatusIcon tone={finding().ok ? 'success' : 'warning'} label={finding().ok ? 'Fine' : 'Warning'}/></span>
                                <span class={['select-text', finding().ok ? 'text-muted' : 'text-foreground']}>{finding().text}</span>
                            </li>
                        )}
                    </For>
                </ul>
                <p class="border-t border-border px-4 py-2 type-small text-faint">Read from the requests and the text of their scripts, so a name built while the script runs is not seen.</p>
        </Panel>
    );
}

/** The first screen of a runner tab: what to send, and how. */
export function RunSetup(props: {runner: Runner}) {
    const checked = () => props.runner.rows.filter((row) => row.on);
    const tests = () => checked().reduce((sum, row) => sum + row.tests, 0);
    const times = () => (props.runner.iterations === 1 ? 'once' : `${props.runner.iterations} times`);
    const environmentName = () => environments().find((e) => e.id === props.runner.environment)?.name;
    const [check, setCheck] = createSignal<RunCheck>();
    // the newest kept run of this folder, or of the whole collection
    const [last, setLast] = createSignal<Run>();
    createEffect(
        () => [props.runner.collection, props.runner.folder, runsCleared()] as const,
        ([collection, folder]) => {
            let stale = false;
            RunService.Runs(collection).then(
                (runs) => { if (!stale) setLast((runs ?? []).find((run) => run.folder === folder)); },
                () => { if (!stale) setLast(undefined); },
            );
            return () => { stale = true; };
        },
    );
    const checksShown = () => !!check()?.findings.length;
    // folded, the list gives its room to the checks
    const [requestsOpen, setRequestsOpen] = createSignal(true);
    createEffect(
        () => [props.runner.rows.map((row) => `${row.path}:${row.on}`).join('\n'), props.runner.environment, environmentChanges()] as const,
        () => {
            let stale = false;
            checkRun(props.runner).then((found) => { if (!stale) setCheck(found); }, () => { if (!stale) setCheck(undefined); });
            return () => { stale = true; };
        },
    );

    return (
        <div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto px-2 pt-2 pb-2">
            <div class="flex min-w-0 items-center gap-3 px-1 py-1">
                <span class="flex size-9 flex-none items-center justify-center rounded-md bg-selected text-muted" aria-hidden="true">
                    <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                        <path d={props.runner.folder ? FOLDER_ICON : COLLECTIONS_ICON}/>
                    </svg>
                </span>
                <div class="min-w-0">
                    <h1 class="truncate type-subtitle">{runnerName(props.runner)}</h1>
                    <div class="flex min-w-0 items-center gap-1.5 type-small text-muted">
                        <Show when={last()} fallback={<span class="truncate text-faint">Not run yet</span>}>
                            {(run) => (
                                <>
                                    <StatusIcon tone={run().summary.failed || run().summary.stopped ? 'danger' : 'success'}/>
                                    <span class="truncate">
                                        Last run #{run().number}{' '}
                                        {run().summary.failed ? `${run().summary.failed} of ${run().steps?.length ?? 0} failed` : run().summary.stopped ? 'was stopped' : 'passed'}
                                        <span class="text-faint"> · {dayOf(run().at)}, {clock(run().at)}</span>
                                    </span>
                                </>
                            )}
                        </Show>
                    </div>
                </div>
            </div>
            <div class="flex min-h-[360px] flex-1 gap-2">
                <div class="flex min-h-0 min-w-[340px] flex-[999_1_420px] flex-col gap-2">
                    <Panel
                        id="run-requests"
                        title="Requests"
                        size="fill"
                        foldable={checksShown()}
                        onToggle={setRequestsOpen}
                        actions={
                            <>
                                <span class="type-small text-faint">{checked().length} of {props.runner.rows.length} checked · {plural(tests(), 'test')}</span>
                                <Show when={props.runner.rows.length}>
                                    <Button variant="ghost" size="sm" class="ml-auto" onClick={() => checkAll(props.runner.id, !checked().length)}>
                                        {checked().length ? 'Uncheck all' : 'Check all'}
                                    </Button>
                                </Show>
                            </>
                        }
                    >
                        <Show when={props.runner.rows.length} fallback={<p class="px-4 py-6 text-muted">No requests in this {props.runner.folder ? 'folder' : 'collection'}.</p>}>
                            <div class="min-h-0 flex-1 overflow-y-auto" data-scrolls>
                                <RunList runner={props.runner} check={check()}/>
                            </div>
                            <p class="border-t border-border px-4 py-2 type-small text-faint">Drag to reorder, or Alt ↑ ↓ on a checkbox. Runs top to bottom.</p>
                        </Show>
                    </Panel>
                    <Show when={checksShown()}>
                        <BeforeYouRun check={check()!} foldable size={requestsOpen() ? 'part' : 'fill'}/>
                    </Show>
                </div>
                <aside class={[card, 'flex min-h-0 min-w-[300px] flex-[1_1_340px] flex-col overflow-y-auto']} aria-labelledby="run-settings">
                    <div class="border-b border-border px-4 py-2.5"><h2 id="run-settings" class="type-subtitle">Run settings</h2></div>
                    <RunSettings runner={props.runner}/>
                    <div class="mt-auto flex flex-wrap items-center gap-3 rounded-b-md border-t border-border bg-surface px-4 py-3">
                        <div class="min-w-0 flex-1">
                            <div class="type-body-strong">{plural(checked().length * props.runner.iterations, 'send')} · {plural(tests() * props.runner.iterations, 'assertion')}</div>
                            <div class="type-small text-faint">{plural(checked().length, 'request')}, {times()}{environmentName() ? `, on ${environmentName()}` : ', with no environment'}</div>
                        </div>
                        <Button variant="primary" disabled={!checked().length} title={`Start run (${shortcut('Enter')})`} onClick={() => void startRun(props.runner.id)}>
                            <span class="flex items-center gap-2">
                                <svg class="size-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={PLAY_ICON}/></svg>
                                Start run
                            </span>
                        </Button>
                    </div>
                </aside>
            </div>
        </div>
    );
}
