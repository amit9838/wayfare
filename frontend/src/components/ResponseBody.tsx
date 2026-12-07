import {For, Show} from "solid-js";
import {Phase, type Response as HttpResponse} from "../../bindings/wayfare/internal/engine";
import {formatPhase, formatSize} from "../lib/format";
import {CodeEditor} from "../design-system";
import {formatJson} from "../lib/json";
import {Menu} from "../menus";
import {active, CONTENT_TYPE} from "../store";

const phaseClass: Record<Phase, string> = {
    [Phase.$zero]: '',
    [Phase.PhaseDNS]: 'bg-timing-dns',
    [Phase.PhaseTCP]: 'bg-timing-tcp',
    [Phase.PhaseTLS]: 'bg-timing-tls',
    [Phase.PhaseWaiting]: 'bg-timing-waiting',
    [Phase.PhaseDownload]: 'bg-timing-download',
};

const isJson = (response: HttpResponse) =>
    response.headers?.some((h) => h.key === CONTENT_TYPE && h.value.includes('json')) ?? false;

/** JSON is indented. Anything else, and JSON with a mistake in it, stays as the server sent it. */
function shownBody(response: HttpResponse) {
    if (!isJson(response)) return response.body;
    const {text, problem} = formatJson(response.body);
    return text && !problem ? text : response.body;
}

/** The phase that took longest, and its share of the whole send. */
function slowest(response: HttpResponse) {
    const length = (t: {start: number; end: number}) => t.end - t.start;
    const [first, ...rest] = response.timing ?? [];
    if (!first) return undefined;
    const found = rest.reduce((a, b) => (length(b) > length(a) ? b : a), first);
    return {phase: found.phase, share: Math.round((length(found) / response.duration) * 100)};
}

export function ResponseBody(props: {response: HttpResponse}) {
    const percent = (ms: number) => (ms / props.response.duration) * 100;

    return (
        <>
            <div class="flex-none border-b border-border p-3 type-small text-muted" aria-label="Timing">
                <For each={props.response.timing ?? []}>
                    {(timing) => (
                        <div class="grid h-[19px] grid-cols-[66px_1fr_64px] items-center">
                            <span>{timing.phase}</span>
                            <span class="relative h-1.5 rounded-full bg-selected/60">
                                <span
                                    // at least 2px, so that a very short phase can still be seen
                                    class={['absolute h-full min-w-0.5 rounded-full', phaseClass[timing.phase]]}
                                    style={{left: `${percent(timing.start)}%`, width: `${percent(timing.end - timing.start)}%`}}
                                />
                            </span>
                            <span class="text-right type-code-sm select-text">{formatPhase(timing.end - timing.start)}</span>
                        </div>
                    )}
                </For>
                <Show when={slowest(props.response)}>
                    {(longest) => (
                        <p class="pt-2 text-faint select-text" data-menu={Menu.Text}>
                            <Show
                                when={longest().phase === Phase.PhaseWaiting}
                                fallback={<>{longest().phase} took the longest: {longest().share}% of the round trip.</>}
                            >
                                Waiting on <code class="type-code-sm text-muted">{props.response.host}</code> accounted
                                for {longest().share}% of the round trip — the usual place to look first.
                            </Show>
                        </p>
                    )}
                </Show>
            </div>
            <Show when={props.response.truncated}>
                <p class="flex-none border-b border-border px-3 py-1 type-small text-warning">
                    Only the start of this {formatSize(props.response.size)} body is shown.
                </p>
            </Show>
            <Show when={props.response.body} fallback={<p class="m-auto text-faint">The response has no body.</p>}>
                <div class="min-h-[120px] flex-1" data-menu={Menu.Response}>
                    <CodeEditor
                        class="h-full"
                        label="Response body"
                        readOnly
                        docKey={active().id}
                        value={shownBody(props.response)}
                        language={isJson(props.response) ? 'json' : 'text'}
                    />
                </div>
            </Show>
        </>
    );
}
