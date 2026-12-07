import {For, Show} from "solid-js";
import {Phase, type Response as HttpResponse} from "../../bindings/wayfare/internal/engine";
import {formatSize} from "../lib/format";
import {jsonParts, type JsonPart} from "../lib/json";
import {Menu} from "../menus";
import {CONTENT_TYPE} from "../store";

// Colouring makes an element per token, which would freeze the window on a large body.
const COLOUR_LIMIT = 200_000;

const jsonClass: Record<NonNullable<JsonPart['kind']>, string> = {
    key: 'text-info',
    string: 'text-success',
    number: 'text-warning',
    keyword: 'text-method-patch',
};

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

function parts(response: HttpResponse): JsonPart[] {
    return isJson(response) && response.body.length <= COLOUR_LIMIT ? jsonParts(response.body) : [{text: response.body}];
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
                <pre class="p-3 type-code break-words whitespace-pre-wrap" data-menu={Menu.Response}>
                    <For each={parts(props.response)}>
                        {(part) => <span class={part.kind && jsonClass[part.kind]}>{part.text}</span>}
                    </For>
                </pre>
            </Show>
        </>
    );
}
