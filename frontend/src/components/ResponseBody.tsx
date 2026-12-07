import {For, Show} from "solid-js";
import {Phase, type Response as HttpResponse} from "../../bindings/wayfare/internal/engine";
import {formatSize} from "../lib/format";
import {CodeEditor} from "../design-system";
import {formatJson} from "../lib/json";
import {Menu} from "../menus";
import {active, CONTENT_TYPE} from "../store";

const phaseClass: Record<Phase, string> = {
    [Phase.$zero]: '',
    [Phase.PhaseDNS]: 'bg-faint',
    [Phase.PhaseTCP]: 'bg-faint',
    [Phase.PhaseTLS]: 'bg-muted',
    [Phase.PhaseWaiting]: 'bg-accent',
    [Phase.PhaseDownload]: 'bg-info',
};

const isJson = (response: HttpResponse) =>
    response.headers?.some((h) => h.key === CONTENT_TYPE && h.value.includes('json')) ?? false;

/** JSON is indented. Anything else, and JSON with a mistake in it, stays as the server sent it. */
function shownBody(response: HttpResponse) {
    if (!isJson(response)) return response.body;
    const {text, problem} = formatJson(response.body);
    return text && !problem ? text : response.body;
}

export function ResponseBody(props: {response: HttpResponse}) {
    const percent = (ms: number) => (ms / props.response.duration) * 100;

    return (
        <>
            <div class="flex-none border-b border-border p-3 type-small text-muted" aria-label="Timing">
                <For each={props.response.timing ?? []}>
                    {(timing) => (
                        <div class="grid h-[19px] grid-cols-[66px_1fr] items-center">
                            <span>{timing.phase}</span>
                            <span class="relative h-1.5">
                                <span
                                    // at least 2px, so that a very short phase can still be seen
                                    class={['absolute h-full min-w-0.5 rounded-full', phaseClass[timing.phase]]}
                                    style={{left: `${percent(timing.start)}%`, width: `${percent(timing.end - timing.start)}%`}}
                                />
                            </span>
                        </div>
                    )}
                </For>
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
