import {createMemo, createSignal, For, Show} from "solid-js";
import {State} from "../../../bindings/wayfare/internal/runner";
import {Button, MethodTag, Panel, Segmented, Stat, StatusIcon} from "../../design-system";
import {environments} from "../../environments";
import {formatTime} from "../../lib/format";
import {shortcut} from "../../lib/platform";
import {editRun, failedPaths, runnerName, selectStep, startRun, testCount, whyFailed, type Runner, type RunStepView} from "../../runner";
import {RunDetail} from "./RunDetail";
import {openExportMenu} from "./RunHistory";

enum Filter {
    All = 'All',
    Failed = 'Failed',
    Passed = 'Passed',
}

const card = 'rounded-lg border border-border bg-surface';
// stays in sight while the table scrolls under it
const heading = 'sticky top-0 z-10 h-8 border-b border-border bg-surface px-3 text-left type-label text-muted';
const cell = 'h-[38px] border-b border-border px-3 group-last:border-b-0';
const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;
const clock = (at: number) => new Date(at).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'});

const timeOf = (step: RunStepView) => (step.outcome?.response.status ? step.outcome.response.duration : undefined);

/** How a run ended, in a line: what failed, or that all passed, or that it was stopped. */
function Banner(props: {runner: Runner}) {
    const r = () => props.runner;
    const total = () => r().steps.length;
    const failed = () => r().summary?.failed ?? 0;
    const ended = () => (r().summary?.passed ?? 0) + failed();
    const failing = () => failedPaths(r());
    const tone = () => (r().error || failed() ? 'danger' : r().summary?.stopped ? 'muted' : 'success');
    const title = () => {
        if (r().error) return 'The run could not start';
        if (failed()) return `${failed()} of ${plural(total(), 'request')} failed`;
        if (r().summary?.stopped) return `Stopped after ${ended()} of ${plural(total(), 'request')}`;
        return `All ${plural(total(), 'request')} passed`;
    };
    const environment = () => environments().find((e) => e.id === r().environment)?.name ?? 'No environment';

    return (
        <div
            class={['flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3', {
                'border-danger/40 bg-danger/8': tone() === 'danger',
                'border-success/30 bg-success/8': tone() === 'success',
                'border-border bg-surface': tone() === 'muted',
            }]}
            role="status"
        >
            <span class="flex size-9 flex-none items-center justify-center rounded-full bg-raised">
                <Show when={tone() !== 'muted'} fallback={<span class="size-2.5 rounded-sm bg-muted" aria-hidden="true"/>}>
                    <StatusIcon tone={tone() === 'danger' ? 'danger' : 'success'}/>
                </Show>
            </span>
            <div class="min-w-[240px] flex-1">
                <h1 class="type-title">{title()}</h1>
                <p class="type-small text-muted">
                    <Show when={r().error} fallback={<>{runnerName(r())} · {environment()} · {formatTime(r().summary?.millis ?? 0)} · finished {clock(r().ended ?? Date.now())}</>}>
                        <span class="text-danger select-text">{r().error}</span>
                    </Show>
                </p>
                <Show when={r().problem}>
                    <p class="type-small text-warning select-text">Not kept in Run history: {r().problem}</p>
                </Show>
            </div>
            <Show when={r().number}>
                <Button variant="outline" aria-haspopup="menu" onClick={(e) => openExportMenu(e.currentTarget, r().collection, r().number!)}>
                    <span class="flex items-center gap-1.5">
                        Export
                        <svg class="size-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                    </span>
                </Button>
            </Show>
            <Button variant="outline" onClick={() => editRun(r().id)}>Edit &amp; run again</Button>
            <Show
                when={failing().length}
                fallback={<Button variant="primary" title={`Run again (${shortcut('Enter')})`} onClick={() => void startRun(r().id)}>Run again</Button>}
            >
                <Button variant="primary" title={`Re-run failed (${shortcut('Enter')})`} onClick={() => void startRun(r().id, failing())}>
                    Re-run {failing().length} failed
                </Button>
            </Show>
        </div>
    );
}

/** The figures of a run: assertions, requests, total time and the slowest. */
function Figures(props: {runner: Runner}) {
    const steps = () => props.runner.steps;
    const assertions = createMemo(() => steps().reduce((sum, step) => {
        const t = testCount(step);
        return {passed: sum.passed + t.passed, total: sum.total + t.total};
    }, {passed: 0, total: 0}));
    const answered = () => steps().filter((s) => timeOf(s) !== undefined);
    const errors = () => answered().filter((s) => s.outcome!.response.status >= 400).length;
    const slowest = createMemo(() => {
        let at = -1;
        steps().forEach((s, n) => { if ((timeOf(s) ?? -1) > (at < 0 ? -1 : timeOf(steps()[at])!)) at = n; });
        return at;
    });
    const tile = [card, 'min-w-[150px] flex-1 px-4 py-3'];

    return (
        <div class="flex flex-wrap gap-3">
            <div class={tile}>
                <Stat label="Assertions" value={assertions().passed} unit={`/ ${assertions().total} passed`}/>
                <Show when={assertions().total}>
                    <div class="mt-2 h-1 rounded-full bg-danger/25" aria-hidden="true">
                        <div class="h-1 rounded-full bg-success" style={{width: `${(assertions().passed / assertions().total) * 100}%`}}/>
                    </div>
                </Show>
            </div>
            <div class={tile}>
                <Stat
                    label="Requests"
                    value={props.runner.summary?.passed ?? 0}
                    unit={`/ ${steps().length} passed`}
                    note={!answered().length ? 'None got a response' : errors() ? `${plural(errors(), 'response')} 4xx or 5xx` : `All ${answered().length} answered 2xx or 3xx`}
                />
            </div>
            <div class={tile}>
                <Stat label="Total time" value={formatTime(props.runner.summary?.millis ?? 0)} mono note={answered().length ? `Avg ${formatTime(answered().reduce((sum, s) => sum + timeOf(s)!, 0) / answered().length)} per request` : undefined}/>
            </div>
            <div class={tile}>
                <Show when={slowest() >= 0} fallback={<Stat label="Slowest" value="—"/>}>
                    <Stat label="Slowest" value={formatTime(timeOf(steps()[slowest()])!)} mono note={props.runner.ran[slowest() % props.runner.ran.length].name}/>
                </Show>
            </div>
        </div>
    );
}

/** The steps in run order, filtered, each with a bar for its time; a row picks the step to look at. */
function ResultTable(props: {runner: Runner; selected: number; foldable: boolean; onToggle: (open: boolean) => void}) {
    const [filter, setFilter] = createSignal(Filter.All);
    const items = () => props.runner.ran.length;
    const shown = createMemo(() => props.runner.steps.flatMap((step, n) => {
        const keep = filter() === Filter.All || (filter() === Filter.Failed ? step.state === State.Failed : step.state === State.Passed);
        return keep ? [n] : [];
    }));
    const longest = createMemo(() => Math.max(1, ...props.runner.steps.map((s) => timeOf(s) ?? 0)));
    let body!: HTMLTableSectionElement;

    const choose = (n: number, focus: boolean) => {
        selectStep(props.runner.id, n);
        if (focus) requestAnimationFrame(() => body.querySelector<HTMLButtonElement>(`[data-step="${n}"]`)?.focus());
    };

    return (
        <Panel
            id="run-results"
            title="Requests, in run order"
            size="fill"
            foldable={props.foldable}
            onToggle={props.onToggle}
            actions={
                <span class="ml-auto">
                    <Segmented name={`run-filter-${props.runner.id}`} label="Show" value={filter()} options={[Filter.All, Filter.Failed, Filter.Passed]} grouped onChange={setFilter}/>
                </span>
            }
        >
            <div class="min-h-0 flex-1 overflow-auto">
                <table class="w-full table-fixed border-separate border-spacing-0">
                    <thead>
                        <tr>
                            <th class={[heading, 'w-12']}>#</th>
                            <th class={heading}>Request</th>
                            <th class={[heading, 'w-[22%]']}>Status</th>
                            <th class={[heading, 'w-[24%]']}>Time</th>
                            <th class={[heading, 'w-20 text-right']}>Tests</th>
                        </tr>
                    </thead>
                    <tbody ref={body}>
                        <For each={shown()} keyed={false}>
                            {(n) => {
                                const step = () => props.runner.steps[n()];
                                const row = () => props.runner.ran[n() % items()];
                                const tests = () => testCount(step());
                                const time = () => timeOf(step());
                                const picked = () => props.selected === n();
                                const slowest = () => time() !== undefined && time() === longest() && props.runner.steps.length > 1;
                                return (
                                    <tr class={['group', {'bg-danger/8': step().state === State.Failed, 'bg-selected': picked()}]}>
                                        <td class={[cell, 'type-code-sm text-faint', {'shadow-[inset_2px_0_0_var(--color-accent)]': picked()}]}>
                                            {props.runner.iterations > 1 ? `${Math.floor(n() / items()) + 1}.${(n() % items()) + 1}` : n() + 1}
                                        </td>
                                        <th scope="row" class={[cell, 'text-left font-normal']}>
                                            <button
                                                type="button"
                                                data-step={n()}
                                                class="focus-ring flex w-full min-w-0 items-center gap-2 rounded-sm text-left"
                                                aria-pressed={picked() ? 'true' : 'false'}
                                                onClick={() => choose(n(), false)}
                                                onKeyDown={(e) => {
                                                    const at = shown().indexOf(n());
                                                    const next = e.key === 'ArrowDown' ? shown()[at + 1] : e.key === 'ArrowUp' ? shown()[at - 1] : undefined;
                                                    if (next === undefined) return;
                                                    e.preventDefault();
                                                    choose(next, true);
                                                }}
                                            >
                                                <MethodTag method={row().method} class="w-[52px] flex-none"/>
                                                <span class={['truncate', {'type-body-strong': step().state === State.Failed}]}>{row().name}</span>
                                            </button>
                                        </th>
                                        <td class={[cell, 'truncate', step().outcome?.response.status ? 'text-foreground' : 'text-danger']}>
                                            {step().outcome?.response.status ? step().outcome!.response.line : step().state === State.NotRun ? 'Not run' : whyFailed(step()).title}
                                        </td>
                                        <td class={cell}>
                                            <Show when={time() !== undefined} fallback={<span class="type-code-sm text-faint">—</span>}>
                                                <span class="flex items-center gap-2">
                                                    <span class="h-1.5 min-w-0 flex-1 rounded-full bg-selected" aria-hidden="true">
                                                        <span class={['block h-1.5 rounded-full', slowest() ? 'bg-warning' : 'bg-border-strong']} style={{width: `${(time()! / longest()) * 100}%`}}/>
                                                    </span>
                                                    <span class={['w-16 flex-none text-right type-code-sm', slowest() ? 'text-warning' : 'text-muted']}>{formatTime(time()!)}</span>
                                                </span>
                                            </Show>
                                        </td>
                                        <td class={[cell, 'text-right type-code-sm']}>
                                            <Show when={tests().total} fallback={<span class="text-faint">—</span>}>
                                                <span class={['inline-flex items-center gap-1.5', tests().passed === tests().total ? 'text-success' : 'text-danger']}>
                                                    <StatusIcon tone={tests().passed === tests().total ? 'success' : 'danger'}/>
                                                    {tests().passed}/{tests().total}
                                                </span>
                                            </Show>
                                        </td>
                                    </tr>
                                );
                            }}
                        </For>
                    </tbody>
                </table>
                <Show when={!shown().length}>
                    <p class="px-4 py-5 text-faint">No {filter().toLowerCase()} requests.</p>
                </Show>
            </div>
        </Panel>
    );
}

type Failure = {n: number; name: string; title: string; detail?: string};

/** Every failed test of the run, or why a request failed without one. */
function failuresOf(runner: Runner): Failure[] {
    return runner.steps.flatMap((step, n) => {
        if (step.state !== State.Failed) return [];
        const name = runner.ran[n % runner.ran.length].name;
        const tests = [...(step.outcome?.pre?.tests ?? []), ...(step.outcome?.tests?.tests ?? [])].filter((t) => !t.passed && !t.skipped);
        return tests.length ? tests.map((t) => ({n, name, title: t.name, detail: t.error})) : [{n, name, ...whyFailed(step)}];
    });
}

function FailedTests(props: {runner: Runner; failures: Failure[]; size: 'fill' | 'part'}) {
    return (
        <Panel id="run-failures" title="Failed tests" heading="label" size={props.size} foldable>
            <ul class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 py-3">
                <For each={props.failures}>
                    {(f) => (
                        <li class="flex items-start gap-2">
                            <span class="mt-0.5"><StatusIcon tone="danger"/></span>
                            <button type="button" class="focus-ring min-w-0 rounded-sm text-left" onClick={() => selectStep(props.runner.id, f.n)}>
                                <span><span class="type-body-strong">{f.name}</span> — {f.title}</span>
                                <Show when={f.detail}>
                                    <span class="block type-code-sm break-words text-muted select-text">{f.detail}</span>
                                </Show>
                            </button>
                        </li>
                    )}
                </For>
            </ul>
        </Panel>
    );
}

/** A run that has ended: how it went, each request, and the one picked looked at closely. */
export function RunResults(props: {runner: Runner}) {
    // the one picked, else the first failure, else the first
    const selected = () => props.runner.selected ?? Math.max(0, props.runner.steps.findIndex((s) => s.state === State.Failed));
    const failures = createMemo(() => failuresOf(props.runner));
    // folded, the table gives its room to the failed tests
    const [tableOpen, setTableOpen] = createSignal(true);

    return (
        <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 pt-3 pb-4">
            <Banner runner={props.runner}/>
            <Show when={props.runner.steps.length}>
                <Figures runner={props.runner}/>
                <div class="flex min-h-[360px] flex-1 gap-4">
                    <div class="flex min-h-0 min-w-[340px] flex-[999_1_480px] flex-col gap-4">
                        <ResultTable runner={props.runner} selected={selected()} foldable={failures().length > 0} onToggle={setTableOpen}/>
                        <Show when={failures().length}>
                            <FailedTests runner={props.runner} failures={failures()} size={tableOpen() ? 'part' : 'fill'}/>
                        </Show>
                    </div>
                    <aside class="flex min-h-0 min-w-[300px] flex-[1_1_360px] flex-col" aria-label="Selected request">
                        <RunDetail runner={props.runner} at={selected()}/>
                    </aside>
                </div>
            </Show>
        </div>
    );
}
