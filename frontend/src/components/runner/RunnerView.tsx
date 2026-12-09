import {createSignal, For, Match, Show, Switch} from "solid-js";
import {Button} from "../../design-system";
import {Phase, type Runner} from "../../runner";
import {HISTORY_ICON, openExportMenu, RunHistory} from "./RunHistory";
import {MenuIcon} from "../../menus";
import {RunLive} from "./RunLive";
import {RunResults} from "./RunResults";
import {RunSetup} from "./RunSetup";

/** What a runner tab does, after its breadcrumb. */
const RUN_KIND = 'Normal test';

/** Collection, folder, Run: as the request tabs' breadcrumb, which this takes the place of. */
function RunBreadcrumb(props: {runner: Runner; onHistory: () => void}) {
    const steps = () => [props.runner.collection, props.runner.folder, props.runner.number ? `Run #${props.runner.number}` : 'Run'].filter(Boolean);
    return (
        <div class="flex flex-none items-center gap-3 px-3 pt-2">
        <div class="flex min-w-0 flex-1 items-center gap-2">
        <nav class="min-w-0" aria-label="Breadcrumb">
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
        {/* the kind of run; a load test will have its own */}
        <span class="flex flex-none items-center gap-2 type-label text-accent"><span class="text-faint" aria-hidden="true">•</span>{RUN_KIND}</span>
        </div>
        <div class="flex flex-none items-center gap-1">
            <Button variant="ghost" size="xs" onClick={() => props.onHistory()}>
                <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d={HISTORY_ICON}/>
                </svg>
                Test history
            </Button>
            {/* a run that has ended and was kept */}
            <Show when={props.runner.phase === Phase.Done && props.runner.number}>
                <span class="h-3.5 w-px bg-border-strong" aria-hidden="true"/>
                <Button
                    variant="ghost"
                    size="xs"
                    aria-haspopup="menu"
                    onClick={(e) => openExportMenu(e.currentTarget, props.runner.collection, props.runner.number!)}
                >
                    <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d={MenuIcon.export}/>
                    </svg>
                    Export
                </Button>
            </Show>
        </div>
        </div>
    );
}

/** The content of a runner tab, in place of the request and response panes. */
export function RunnerView(props: {runner: Runner}) {
    const [history, setHistory] = createSignal(false);
    return (
        <div class="flex min-h-0 flex-1 flex-col bg-pane">
            <RunBreadcrumb runner={props.runner} onHistory={() => setHistory(true)}/>
            <RunHistory open={history()} collection={props.runner.collection} onClose={() => setHistory(false)}/>
            <Switch fallback={<RunResults runner={props.runner}/>}>
                <Match when={props.runner.phase === Phase.Setup}><RunSetup runner={props.runner}/></Match>
                <Match when={props.runner.phase === Phase.Running}><RunLive runner={props.runner}/></Match>
            </Switch>
        </div>
    );
}
