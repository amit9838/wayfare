import {For} from "solid-js";
import {jsonParts, type JsonPart} from "../lib/json";
import type {SampleResponse} from "../sample";

const jsonClass: Record<NonNullable<JsonPart['kind']>, string> = {
    key: 'text-info',
    string: 'text-success',
    number: 'text-warning',
    keyword: 'text-method-patch',
};

const phaseClass: Record<string, string> = {
    DNS: 'bg-faint',
    TCP: 'bg-faint',
    TLS: 'bg-muted',
    Waiting: 'bg-accent',
    Download: 'bg-info',
};

export function ResponseBody(props: {response: SampleResponse}) {
    return (
        <>
            <div class="flex-none border-b border-border p-3 type-small text-muted" aria-label="Timing">
                <For each={props.response.timing}>
                    {(timing) => (
                        <div class="grid h-[19px] grid-cols-[66px_1fr] items-center">
                            <span>{timing.phase}</span>
                            <span class="relative h-1.5">
                                <span
                                    class={['absolute h-full rounded-full', phaseClass[timing.phase]]}
                                    style={{left: `${timing.start}%`, width: `${timing.end - timing.start}%`}}
                                />
                            </span>
                        </div>
                    )}
                </For>
            </div>
            <pre class="p-3 type-code" data-menu="response">
                <For each={jsonParts(props.response.body)}>
                    {(part) => <span class={part.kind && jsonClass[part.kind]}>{part.text}</span>}
                </For>
            </pre>
        </>
    );
}
