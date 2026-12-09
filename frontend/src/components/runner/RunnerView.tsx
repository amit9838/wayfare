import {createSignal, For, Match, Show, Switch} from "solid-js";
import {Button} from "../../design-system";
import {Phase, type Runner} from "../../runner";
import {RunHistory} from "./RunHistory";
import {RunLive} from "./RunLive";
import {RunResults} from "./RunResults";
import {RunSetup} from "./RunSetup";

/** Collection, folder, Run: as the request tabs' breadcrumb, which this takes the place of. */
function RunBreadcrumb(props: {runner: Runner; onHistory: () => void}) {
    const steps = () => [props.runner.collection, props.runner.folder, props.runner.number ? `Run #${props.runner.number}` : 'Run'].filter(Boolean);
    return (
        <div class="flex flex-none items-center gap-3 px-3 pt-2">
        <nav class="min-w-0 flex-1" aria-label="Breadcrumb">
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
        <Button variant="link" class="flex-none type-small" onClick={() => props.onHistory()}>Run history</Button>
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
