import {For, Match, Show, Switch} from "solid-js";
import {Button} from "../../design-system";
import {shortcut} from "../../lib/platform";
import {editRun, pauseRun, Phase, resumeRun, startRun, stopRun, type Runner} from "../../runner";
import {RunLive} from "./RunLive";
import {RunLog} from "./RunLog";
import {RunSetup} from "./RunSetup";

/** Collection, folder, Run: as the request tabs' breadcrumb, which this takes the place of. */
function RunBreadcrumb(props: {runner: Runner}) {
    const steps = () => [props.runner.collection, props.runner.folder, 'Run'].filter(Boolean);
    return (
        <nav class="flex-none px-3 pt-2" aria-label="Breadcrumb">
            <ol class="flex h-5 min-w-0 items-center gap-1 type-small text-faint">
                <For each={steps()} keyed={false}>
                    {(step, index) => {
                        const last = () => index === steps().length - 1;
                        return (
                            <li class={['flex items-center gap-1', last() ? 'min-w-0' : 'max-w-[160px] flex-none']} aria-current={last() ? 'page' : 'false'}>
                                <span class={['min-w-0 truncate', {'text-foreground': last()}]}>{step()}</span>
                                <Show when={!last()}>
                                    <svg class="size-3 flex-none text-faint" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                        <path d="m9 6 6 6-6 6"/>
                                    </svg>
                                </Show>
                            </li>
                        );
                    }}
                </For>
            </ol>
        </nav>
    );
}

/** A run going on or ended: what it is doing, and every step so far. */
function RunProgressView(props: {runner: Runner}) {
    const running = () => props.runner.phase === Phase.Running;
    const done = () => props.runner.steps.filter((s) => s.outcome || s.error).length;
    const failed = () => props.runner.summary?.failed ?? 0;
    const title = () => {
        if (running()) return props.runner.paused ? 'Paused' : `Request ${Math.min(done() + 1, props.runner.steps.length)} of ${props.runner.steps.length}`;
        if (props.runner.error) return 'The run could not start';
        if (props.runner.summary?.stopped && !failed()) return 'Stopped';
        return failed() ? `${failed()} of ${props.runner.steps.length} failed` : `All ${props.runner.steps.length} passed`;
    };

    return (
        <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 pt-3 pb-6">
            <div class="flex flex-wrap items-end gap-3">
                <div class="min-w-0 flex-1" role="status">
                    <div class={['type-label', running() ? 'text-accent' : 'text-muted']}>{running() ? 'Running' : 'Normal test'}</div>
                    <h1 class="type-title">{title()}</h1>
                    <Show when={props.runner.error}>
                        <p class="text-danger select-text">{props.runner.error}</p>
                    </Show>
                </div>
                <Show
                    when={running()}
                    fallback={
                        <>
                            <Button variant="outline" onClick={() => editRun(props.runner.id)}>Edit &amp; run again</Button>
                            <Button variant="primary" title={`Run again (${shortcut('Enter')})`} onClick={() => void startRun(props.runner.id)}>Run again</Button>
                        </>
                    }
                >
                    <Button variant="outline" onClick={() => (props.runner.paused ? resumeRun : pauseRun)(props.runner.id)}>
                        {props.runner.paused ? 'Resume' : 'Pause'}
                    </Button>
                    <Button variant="danger" title={`Stop run (${shortcut('Enter')})`} onClick={() => stopRun(props.runner.id)}>Stop run</Button>
                </Show>
            </div>
            <section class="overflow-hidden rounded-lg border border-border bg-surface" aria-label="Log">
                <RunLog runner={props.runner}/>
            </section>
        </div>
    );
}

/** The content of a runner tab, in place of the request and response panes. */
export function RunnerView(props: {runner: Runner}) {
    return (
        <div class="flex min-h-0 flex-1 flex-col bg-pane">
            <RunBreadcrumb runner={props.runner}/>
            <Switch fallback={<RunProgressView runner={props.runner}/>}>
                <Match when={props.runner.phase === Phase.Setup}><RunSetup runner={props.runner}/></Match>
                <Match when={props.runner.phase === Phase.Running}><RunLive runner={props.runner}/></Match>
            </Switch>
        </div>
    );
}
