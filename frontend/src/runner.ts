// The runner tabs: a folder's or a collection's saved requests, sent one after
// another by Go (RunService), each step pushed back as an event.
import {CancelError, Events, type CancellablePromise} from "@wailsio/runtime";
import type {Finished} from "../bindings/wayfare";
import {createEffect, createRoot, createSignal, createStore} from "solid-js";
import {RunService} from "../bindings/wayfare";
import {RunStep} from "../bindings/events";
import {FailureKind} from "../bindings/wayfare/internal/engine";
import {State, type Finding, type Item, type Outcome, type Summary, type Uses} from "../bindings/wayfare/internal/runner";
import {Format} from "../bindings/wayfare/internal/runs";
import type {Saved} from "../bindings/wayfare/internal/storage";
import {currentCollection, library} from "./collections";
import {openDialog} from "./dialogs";
import type {Method} from "./design-system/method";
import {refreshEnvironments} from "./environments";
import {record} from "./history";
import {settings} from "./settings";
import {forRun, showRunner, state} from "./store";

/** What a runner tab shows. */
export enum Phase {
    Setup = 'setup',
    Running = 'running',
    Done = 'done',
}

/** A runner tab's icon: a play triangle, filled. */
export const PLAY_ICON = 'M7 4l13 8-13 8z';

/** A step not started yet: Go's zero value of State. */
export const QUEUED = State.$zero;

/** One request of the list, as it was when the list was read. */
export type RunRow = {
    path: string;
    name: string;
    method: Method;
    url: string;
    /** How many tests its script declares; a count of the calls written, not of those run. */
    tests: number;
    on: boolean;
};

/** One request of one iteration, as the run left it. */
export type RunStepView = {
    state: State;
    outcome?: Outcome;
    error?: string;
    /** The address with its variables filled, while it is sending. */
    url?: string;
};

export type Runner = {
    /** The tab's ID, which is also the run's in RunService. */
    id: number;
    collection: string;
    /** Empty for the whole collection. */
    folder: string;
    /** The list in run order; unchecked rows are left out of a run. */
    rows: RunRow[];
    environment: string;
    iterations: number;
    delay: number;
    stopOnFailure: boolean;
    keepVariables: boolean;
    keepResponses: boolean;
    phase: Phase;
    paused: boolean;
    /** The rows that went into the last run, in order. */
    ran: RunRow[];
    /** Every step of the last run: ran.length for each iteration. */
    steps: RunStepView[];
    summary?: Summary;
    /** The number the last run is kept under; none if it could not be kept. */
    number?: number;
    /** Why the last run could not be kept. */
    problem?: string;
    /** Why the run could not start, or broke off. */
    error?: string;
    started?: number;
    ended?: number;
    /** The step whose details are shown, if one is chosen. */
    selected?: number;
};

const [runners, setRunners] = createStore({open: [] as Runner[]});
export {runners};

let lastId = 0;

// The run in flight of each tab, to stop it; and what each run's rows are saved
// as, for History. Not in the store, as nothing draws them.
const calls = new Map<number, CancellablePromise<Finished>>();
const sentAs = new Map<number, ReturnType<typeof forRun>[]>();

/** The runner tab shown, if one is. */
export const shownRunner = () => runners.open.find((r) => r.id === state.runner);

/** What a runner runs, for its tab and heading. */
export const runnerName = (runner: Runner) => runner.folder || runner.collection;

/** A runner tab's title: "Run #12 · Posts" once a run is kept. */
export const runnerTitle = (runner: Runner) => `Run${runner.number ? ` #${runner.number}` : ''} · ${runnerName(runner)}`;

const TEST_CALL = /\b(?:wa|pm)\.test\s*\(/g;
const countTests = (source: string) => source.match(TEST_CALL)?.length ?? 0;

function toRow(saved: Saved): RunRow {
    const tab = state.open.find((r) => r.path === saved.path);
    return {
        path: saved.path,
        name: saved.request.name,
        method: (tab?.method ?? saved.request.method) as Method,
        url: tab?.url ?? saved.request.url,
        tests: countTests(tab?.tests ?? saved.request.tests),
        on: true,
    };
}

/** A folder's saved requests; for the whole collection, those in no folder and then each folder's. */
function listed(collection: string, folder: string): Saved[] {
    const all = (library().requests ?? []).filter((r) => r.collection === collection);
    if (folder) return all.filter((r) => r.folder === folder);
    const folders = library().collections?.find((c) => c.name === collection)?.folders ?? [];
    return [...all.filter((r) => !r.folder), ...folders.flatMap((name) => all.filter((r) => r.folder === name))];
}

function change(id: number, edit: (runner: Runner) => void) {
    setRunners((s) => {
        const runner = s.open.find((r) => r.id === id);
        if (runner) edit(runner);
    });
}

/**
 * Show the runner of a folder, or of the whole collection if folder is empty,
 * opening a tab for it if there is none.
 */
export function openRunner(collection: string, folder = '') {
    const open = runners.open.find((r) => r.collection === collection && r.folder === folder);
    if (open) {
        showRunner(open.id);
        return;
    }
    const runner: Runner = {
        id: ++lastId,
        collection,
        folder,
        rows: listed(collection, folder).map(toRow),
        environment: settings().environment,
        iterations: 1,
        delay: 0,
        stopOnFailure: false,
        keepVariables: true,
        keepResponses: true,
        phase: Phase.Setup,
        paused: false,
        ran: [],
        steps: [],
    };
    setRunners((s) => { s.open.push(runner); });
    showRunner(runner.id);
}

/** Go back to the list, read again from the files, keeping the order and the ticks that still apply. */
export function editRun(id: number) {
    change(id, (r) => {
        const fresh = listed(r.collection, r.folder).map(toRow);
        const known = new Map(r.rows.map((row, i) => [row.path, {row, i}]));
        // kept rows first, in the order chosen; new ones after, in the sidebar's
        const kept = fresh.filter((row) => known.has(row.path)).sort((a, b) => known.get(a.path)!.i - known.get(b.path)!.i);
        r.rows = [...kept.map((row) => ({...row, on: known.get(row.path)!.row.on})), ...fresh.filter((row) => !known.has(row.path))];
        r.phase = Phase.Setup;
    });
}

type Options = Pick<Runner, 'environment' | 'iterations' | 'delay' | 'stopOnFailure' | 'keepVariables' | 'keepResponses'>;

export function setRunOption<K extends keyof Options>(id: number, key: K, value: Options[K]) {
    change(id, (r) => { (r as Options)[key] = value; });
}

export function checkRow(id: number, index: number, on: boolean) {
    change(id, (r) => { r.rows[index].on = on; });
}

export function checkAll(id: number, on: boolean) {
    change(id, (r) => { for (const row of r.rows) row.on = on; });
}

/** Move a row to another place in the list. */
export function moveRow(id: number, from: number, to: number) {
    change(id, (r) => {
        if (from === to || to < 0 || to >= r.rows.length) return;
        const [row] = r.rows.splice(from, 1);
        r.rows.splice(to, 0, row);
    });
}

export function selectStep(id: number, step: number | undefined) {
    change(id, (r) => { r.selected = step; });
}

/** The paths of the requests that failed in the last run, once each, in run order. */
export const failedPaths = (runner: Runner) =>
    [...new Set(runner.steps.flatMap((step, n) => (step.state === State.Failed ? [runner.ran[n % runner.ran.length].path] : [])))];

/** The rows wanted, in order, and what each would send; a request deleted since the list was read is left out. */
function toSend(rows: RunRow[], wanted: (row: RunRow) => boolean) {
    const saved = new Map((library().requests ?? []).map((r) => [r.path, r]));
    const ran = rows.filter((row) => wanted(row) && saved.has(row.path));
    const sending = ran.map((row) => forRun(saved.get(row.path)!));
    const items: Item[] = ran.map((row, i) => ({path: row.path, name: row.name, request: sending[i].outgoing, pre: sending[i].pre, tests: sending[i].tests}));
    return {ran, sending, items};
}

/** What the checked rows would do with variables, and the checks shown before the run. */
export type RunCheck = {
    /** By path: the variables a request sets and reads. */
    uses: Map<string, Uses>;
    findings: Finding[];
};

/** Read the checked rows, in order, for variables used before anything sets them, and bearer tokens missing. */
export async function checkRun(runner: Runner): Promise<RunCheck> {
    const {ran, sending, items} = toSend(runner.rows, (row) => row.on);
    const review = await RunService.Check(runner.collection, runner.environment, items);
    const noToken = ran.filter((_, i) => sending[i].bearer && !sending[i].token.trim());
    return {
        uses: new Map(ran.map((row, i) => [row.path, review.uses?.[i] ?? {sets: [], reads: []}])),
        findings: [
            ...(review.findings ?? []),
            ...noToken.map((row) => ({ok: false, text: `${row.name} sends a bearer token, and has none: tokens are not saved, so open it and enter one`})),
        ],
    };
}

/**
 * Send the checked rows, in order; or, given only, those of its paths, in the
 * list's order, whether checked or not.
 */
export async function startRun(id: number, only?: string[]) {
    const runner = runners.open.find((r) => r.id === id);
    if (!runner || runner.phase === Phase.Running) return;
    const {ran, sending, items} = toSend(runner.rows, (row) => (only ? only.includes(row.path) : row.on));
    if (!ran.length) return;
    sentAs.set(id, sending);

    change(id, (r) => {
        r.ran = ran.map((row) => ({...row}));
        r.steps = Array.from({length: ran.length * r.iterations}, () => ({state: QUEUED}));
        r.phase = Phase.Running;
        r.paused = false;
        r.summary = undefined;
        r.number = undefined;
        r.problem = undefined;
        r.error = undefined;
        r.selected = undefined;
        r.started = Date.now();
        r.ended = undefined;
    });
    const plan = {
        items,
        iterations: runner.iterations,
        delay: runner.delay,
        stopOnFailure: runner.stopOnFailure,
    };
    const options = {
        collection: runner.collection,
        environment: runner.environment,
        keepVariables: runner.keepVariables,
        keepResponses: runner.keepResponses,
    };
    const call = RunService.Start(id, runner.folder, plan, options);
    calls.set(id, call);
    try {
        const finished = await call;
        change(id, (r) => {
            r.summary = finished.summary;
            r.number = finished.number || undefined;
            r.problem = finished.problem || undefined;
        });
    } catch (error) {
        if (!(error instanceof CancelError)) {
            change(id, (r) => { r.error = error instanceof Error ? error.message : String(error); });
        }
    } finally {
        calls.delete(id);
        change(id, (r) => {
            r.phase = Phase.Done;
            r.paused = false;
            r.ended = Date.now();
            // what a stop left unsent
            for (const step of r.steps) {
                if (step.state === QUEUED || step.state === State.Sending) step.state = State.NotRun;
            }
        });
        // a script may have changed the environment's file
        if (options.keepVariables) await refreshEnvironments();
    }
}

/** What a request of the last run sends, as written, its variables unfilled. */
export const sentRequest = (id: number, index: number) => sentAs.get(id)?.[index]?.outgoing;
export const sentBody = (id: number, index: number) => sentRequest(id, index)?.body ?? '';

/**
 * The variables that steps before one set or removed, each with the latest step
 * that did, so that a request can say where a value came from.
 */
export function setBefore(runner: Runner, before: number) {
    const by = new Map<string, number>();
    runner.steps.slice(0, before).forEach((step, n) => {
        for (const result of [step.outcome?.pre, step.outcome?.tests]) {
            for (const change of result?.changes ?? []) by.set(change.name, n);
        }
    });
    return by;
}

/** The tests of a step that passed, and all those that ran (skipped ones aside). */
export function testCount(step: RunStepView) {
    const all = [...(step.outcome?.pre?.tests ?? []), ...(step.outcome?.tests?.tests ?? [])].filter((t) => !t.skipped);
    return {passed: all.filter((t) => t.passed).length, total: all.length};
}

/** Why a failed step failed, in one line: its first failing test, or what stopped it. */
export function whyFailed(step: RunStepView) {
    if (step.error) return {title: 'Could not be tried', detail: step.error};
    const failure = step.outcome?.response.failure;
    if (failure) return {title: failure.title, detail: failure.message};
    for (const result of [step.outcome?.pre, step.outcome?.tests]) {
        const test = result?.tests?.find((t) => !t.passed && !t.skipped);
        if (test) return {title: test.name, detail: test.error};
        if (result?.error) return {title: 'The script failed', detail: result.error};
    }
    return {title: 'Failed', detail: ''};
}

// Counts the times kept runs were cleared, for the lists of them to read again.
const [runsCleared, setRunsCleared] = createSignal(0);
export {runsCleared};

/** Forget every run kept for a collection. */
export async function clearRuns(collection: string) {
    await RunService.ClearRuns(collection);
    setRunsCleared((n) => n + 1);
}

/** Stop a run: the request in flight is cancelled, and the rest are not sent. It still ends on its results. */
export function stopRun(id: number) {
    if (calls.has(id)) void RunService.Stop(id);
}

export function pauseRun(id: number) {
    void RunService.Pause(id);
    change(id, (r) => { r.paused = true; });
}

export function resumeRun(id: number) {
    void RunService.Resume(id);
    change(id, (r) => { r.paused = false; });
}

/** Close a runner tab, stopping its run. The request tabs are shown again. */
export function closeRunner(id: number) {
    calls.get(id)?.cancel();
    sentAs.delete(id);
    const index = runners.open.findIndex((r) => r.id === id);
    const shown = state.runner === id;
    setRunners((s) => { s.open.splice(index, 1); });
    if (shown) showRunner(undefined);
}

const reportNames: Record<Format, string> = {
    [Format.$zero]: '',
    [Format.FormatJSON]: 'JSON report',
    [Format.FormatJUnit]: 'JUnit XML report',
};
export const REPORT_FORMATS = [Format.FormatJSON, Format.FormatJUnit];
export const reportName = (format: Format) => reportNames[format];

/** Write a kept run as a report, asking where. */
export async function exportRun(collection: string, number: number, format: Format) {
    try {
        const path = await RunService.Export(collection, number, format);
        if (!path) return;
        openDialog({kind: 'notice', title: 'Run exported', message: `Run #${number} written to ${path}. It holds names, statuses, times and test results, not responses.`, notes: []});
    } catch (error) {
        openDialog({kind: 'notice', title: 'Export failed', message: error instanceof Error ? error.message : String(error), notes: []});
    }
}

/** A step that has ended goes into History, as a lone send does. */
function recordStep(id: number, collection: string, index: number, outcome: Outcome) {
    const sent = sentAs.get(id)?.[index];
    if (!sent) return;
    // a variable with no value, or a script that failed, stops a request before it goes
    if (outcome.response.failure?.kind === FailureKind.FailureVariable || outcome.pre?.error) return;
    record(collection, {at: Date.now(), request: sent.file, token: sent.token, status: outcome.response.status, duration: outcome.response.duration});
}

Events.On(RunStep, (event) => {
    const {run, step, url} = event.data;
    const runner = runners.open.find((r) => r.id === run);
    if (!runner) return;
    const at = step.iteration * runner.ran.length + step.index;
    change(run, (r) => {
        if (!r.steps[at]) return;
        // the address it went to stays, for its details
        r.steps[at] = {state: step.state, outcome: step.outcome ?? undefined, error: step.error || undefined, url: url || r.steps[at].url};
    });
    if (step.outcome) recordStep(run, runner.collection, step.index, step.outcome);
});

// Another collection shown: its runners close, as its request tabs do.
createRoot(() => createEffect(
    () => currentCollection(),
    (collection) => {
        for (const runner of runners.open.filter((r) => r.collection !== collection)) closeRunner(runner.id);
    },
));
