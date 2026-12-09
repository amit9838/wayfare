import {createEffect, createMemo, createSignal, For, onSettled, Show} from "solid-js";
import {State} from "../../../bindings/wayfare/internal/runner";
import {Button, MethodTag, Panel, Stat, StatusIcon} from "../../design-system";
import {environments} from "../../environments";
import {formatTime} from "../../lib/format";
import {shortcut} from "../../lib/platform";
import {pauseRun, QUEUED, resumeRun, runnerName, selectStep, sentBody, setBefore, stopRun, testCount, whyFailed, type Runner} from "../../runner";
import {RunDetail} from "./RunDetail";
import {RunLog} from "./RunLog";
import {SentBody} from "./SentBody";

const card = 'rounded-md border border-border bg-surface';
// Above this many steps the bar has no room for a name under each.
const NAMED_SEGMENTS = 8;
const TICK = 100; // ms between updates of the elapsed time
const VARIABLE = /\{\{\s*([^{}]+?)\s*\}\}/g;

const segment: Record<State, string> = {
    [QUEUED]: 'bg-selected',
    [State.Sending]: 'bg-accent',
    [State.Passed]: 'bg-success',
    [State.Failed]: 'bg-danger',
    [State.NotRun]: 'bg-border',
};

/** One segment for each step, in its state's colour, with the request's name under it if there is room. */
function ProgressBar(props: {runner: Runner}) {
    const count = (state: State) => props.runner.steps.filter((s) => s.state === state).length;
    const said = () => `${props.runner.steps.length} requests: ${count(State.Passed)} passed, ${count(State.Failed)} failed, ${count(State.Sending)} in progress, ${count(QUEUED)} queued`;
    const named = () => props.runner.steps.length <= NAMED_SEGMENTS;
    return (
        <div class="flex flex-col gap-2" role="img" aria-label={said()}>
            <div class="flex gap-1">
                <For each={props.runner.steps} keyed={false}>
                    {(step) => <div class={['h-2.5 min-w-0.5 flex-1 rounded-sm motion-safe:transition-colors', segment[step().state]]}/>}
                </For>
            </div>
            <Show when={named()}>
                <div class="flex gap-1 type-small text-muted" aria-hidden="true">
                    <For each={props.runner.steps} keyed={false}>
                        {(step, n) => (
                            <span class={['min-w-0 flex-1 truncate', {
                                'text-danger': step().state === State.Failed,
                                'text-foreground': step().state === State.Sending,
                                'text-faint': step().state === QUEUED || step().state === State.NotRun,
                            }]}>
                                {props.runner.ran[n % props.runner.ran.length].name}
                            </span>
                        )}
                    </For>
                </div>
            </Show>
        </div>
    );
}

/** The request going out: where to, what it carries, and where its variables came from. */
function NowSending(props: {runner: Runner; at: number; foldable: boolean}) {
    const step = () => props.runner.steps[props.at];
    const index = () => props.at % props.runner.ran.length;
    const row = () => props.runner.ran[index()];
    const body = () => sentBody(props.runner.id, index());
    const sources = createMemo(() => {
        const by = setBefore(props.runner, props.at);
        const used = new Set([...`${row().url}\n${body()}`.matchAll(VARIABLE)].map((m) => m[1]));
        return [...used].filter((name) => by.has(name)).map((name) => {
            const n = by.get(name)!;
            return {name, by: props.runner.ran[n % props.runner.ran.length].name, n: n + 1};
        });
    });

    return (
        <Panel
            id="now-sending"
            title="Now sending"
            heading="label"
            // with a body, it takes the height left in the side
            size={body().trim() ? 'fill' : 'auto'}
            foldable={props.foldable}
            actions={<span class="ml-auto type-code-sm text-accent">{props.runner.paused ? 'paused after this' : `request ${props.at + 1}`}</span>}
        >
            <div class="flex min-h-0 flex-1 flex-col gap-3 p-4">
                <div class="flex min-w-0 items-center gap-2">
                    <MethodTag method={row().method}/>
                    <span class="truncate type-body-strong">{row().name}</span>
                </div>
                <div class="overflow-x-auto rounded-md border border-border bg-field px-2.5 py-1.5 type-code-sm whitespace-nowrap select-text">{step().url ?? row().url}</div>
                <For each={sources()}>
                    {(source) => (
                        <div class="flex items-start gap-2 type-small text-muted">
                            <StatusIcon tone="success"/>
                            <span><span class="type-code-sm text-foreground">{source.name}</span>, set by {source.by} ({source.n})</span>
                        </div>
                    )}
                </For>
                <SentBody id={props.runner.id} index={index()}/>
            </div>
        </Panel>
    );
}

/** Every step that has failed so far, the first at the top, for a look while the run goes on. */
function Failures(props: {runner: Runner; at: number[]; foldable: boolean}) {
    return (
        <Panel
            id="failures"
            title="Failures"
            heading="label"
            size="fill"
            foldable={props.foldable}
            actions={<span class="ml-auto type-code-sm text-danger">{props.at.length} failed</span>}
        >
            <ul class="flex min-h-0 flex-1 flex-col overflow-y-auto">
                <For each={props.at}>
                    {(at) => {
                        const why = () => whyFailed(props.runner.steps[at]);
                        return (
                            <li class="flex items-start gap-2 border-b border-border px-4 py-2.5 last:border-b-0">
                                <span class="mt-0.5"><StatusIcon tone="danger"/></span>
                                <div class="flex min-w-0 flex-1 flex-col">
                                    <span class="truncate">{props.runner.ran[at % props.runner.ran.length].name}</span>
                                    <span class="type-small text-danger">{why().title}</span>
                                    <Show when={why().detail}>
                                        <span class="type-code-sm break-words text-muted select-text">{why().detail}</span>
                                    </Show>
                                </div>
                                <Button variant="link" class="flex-none type-small" onClick={() => selectStep(props.runner.id, at)}>Inspect</Button>
                            </li>
                        );
                    }}
                </For>
            </ul>
        </Panel>
    );
}

/** A run going on: how far it has got, the steps so far, and what is going out now. */
export function RunLive(props: {runner: Runner}) {
    const [now, setNow] = createSignal(Date.now());
    onSettled(() => {
        const timer = setInterval(() => setNow(Date.now()), TICK);
        return () => clearInterval(timer);
    });

    const steps = () => props.runner.steps;
    const count = (state: State) => steps().filter((s) => s.state === state).length;
    const sending = () => steps().findIndex((s) => s.state === State.Sending);
    const failed = createMemo(() => steps().flatMap((s, n) => (s.state === State.Failed ? [n] : [])));
    const position = () => (sending() >= 0 ? sending() : count(State.Passed) + count(State.Failed)) + 1;
    const assertions = createMemo(() => steps().reduce((sum, step) => {
        const t = testCount(step);
        return {passed: sum.passed + t.passed, total: sum.total + t.total};
    }, {passed: 0, total: 0}));
    // the log follows the request going out, unless it is being read
    let log!: HTMLDivElement;
    let reading = false;
    createEffect(sending, (at) => {
        if (at < 0 || reading) return;
        const row = log.querySelectorAll('tbody tr')[at] as HTMLElement | undefined;
        const head = log.querySelector('thead')?.offsetHeight ?? 0;
        if (!row) return;
        if (row.offsetTop - head < log.scrollTop) log.scrollTop = row.offsetTop - head;
        else if (row.offsetTop + row.offsetHeight > log.scrollTop + log.clientHeight) log.scrollTop = row.offsetTop + row.offsetHeight - log.clientHeight;
    });
    const detailShown = () => props.runner.selected !== undefined && !!props.runner.steps[props.runner.selected];
    // how many panels share the side: each folds once there is more than one
    const asideCount = () => [detailShown(), sending() >= 0, failed().length > 0].filter(Boolean).length;
    const environment = () => environments().find((e) => e.id === props.runner.environment)?.name ?? 'No environment';

    return (
        <div class="flex min-h-0 flex-1 flex-col gap-2 overflow-auto px-2 pt-2 pb-2">
            <div class="flex flex-wrap items-end gap-3">
                <div class="min-w-0 flex-1" role="status">
                    <div class="flex items-center gap-2 type-label text-accent">
                        <span class="size-2 rounded-full bg-accent" aria-hidden="true"/>
                        {props.runner.paused ? 'Paused' : 'Running'}
                    </div>
                    <h1 class="type-title">{runnerName(props.runner)} — request {Math.min(position(), steps().length)} of {steps().length}</h1>
                    <p class="text-muted">
                        {environment()} · {props.runner.keepVariables ? 'what scripts set is kept' : 'what scripts set is kept for this run only'}
                    </p>
                </div>
                <Button variant="outline" onClick={() => (props.runner.paused ? resumeRun : pauseRun)(props.runner.id)}>
                    {props.runner.paused ? 'Resume' : 'Pause'}
                </Button>
                <Button variant="danger" title={`Stop run (${shortcut('Enter')})`} onClick={() => stopRun(props.runner.id)}>
                    <span class="flex items-center gap-2">
                        <svg class="size-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>
                        Stop run
                    </span>
                </Button>
            </div>

            <section class={[card, 'flex flex-col gap-4 p-4']} aria-label="Progress">
                <ProgressBar runner={props.runner}/>
                <div class="flex flex-wrap gap-x-8 gap-y-3 border-t border-border pt-3">
                    <Stat label="Passed" value={<span class={{'text-success': count(State.Passed) > 0}}>{count(State.Passed)}</span>}/>
                    <Stat label="Failed" value={<span class={{'text-danger': count(State.Failed) > 0}}>{count(State.Failed)}</span>}/>
                    <Stat label="Remaining" value={count(QUEUED) + count(State.Sending)}/>
                    <Stat label="Assertions" value={assertions().passed} unit={`/ ${assertions().total} passed`}/>
                    <Stat label="Elapsed" value={formatTime(now() - (props.runner.started ?? now()))} mono/>
                </div>
            </section>

            <div class="flex min-h-[320px] flex-1 gap-2">
                <section class={[card, 'flex min-h-0 min-w-[340px] flex-[999_1_480px] flex-col overflow-hidden']} aria-labelledby="live-log">
                    <div class="flex flex-wrap items-center gap-x-3 border-b border-border px-4 py-2.5">
                        <h2 id="live-log" class="type-subtitle">Live log</h2>
                        <span class="type-small text-faint">Pick a finished request to look at it while the run goes on</span>
                    </div>
                    <div
                        ref={log}
                        class="min-h-0 flex-1 overflow-auto"
                        // while the pointer is on it, someone is reading: it stops following
                        onPointerEnter={() => { reading = true; }}
                        onPointerLeave={() => { reading = false; }}
                    >
                        <RunLog runner={props.runner} onSelect={(n) => selectStep(props.runner.id, n)}/>
                    </div>
                </section>
                <aside class="flex min-h-0 min-w-[300px] flex-[1_1_320px] flex-col gap-2 overflow-y-auto" aria-label="Details">
                    <Show when={props.runner.selected !== undefined && props.runner.steps[props.runner.selected]}>
                        <RunDetail runner={props.runner} at={props.runner.selected!} onClose={() => selectStep(props.runner.id, undefined)}/>
                    </Show>
                    <Show when={sending() >= 0}>
                        <NowSending runner={props.runner} at={sending()} foldable={asideCount() > 1}/>
                    </Show>
                    <Show when={failed().length}>
                        <Failures runner={props.runner} at={failed()} foldable={asideCount() > 1}/>
                    </Show>
                </aside>
            </div>
        </div>
    );
}
