import {createSignal, Show} from "solid-js";
import {StatusBadge, Tabs} from "../design-system";
import {active} from "../store";
import {ResponseBody} from "./ResponseBody";

type Section = 'body' | 'headers' | 'cookies' | 'tests';

const empty = 'flex min-h-0 flex-1 flex-col items-center justify-center text-faint';

export function ResponsePane() {
    const [section, setSection] = createSignal<Section>('body');

    return (
        <section class="flex min-h-0 flex-col border-l border-border" aria-label="Response">
            <div class="flex min-h-[45px] flex-none flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1">
                <div class="flex items-center gap-4 whitespace-nowrap type-code text-muted select-text" role="status" data-menu="text">
                    <Show when={active().response}>
                        {(response) => (
                            <>
                                <StatusBadge tone="success" label={response().status}/>
                                <span>{response().time}</span>
                                <span>{response().size}</span>
                            </>
                        )}
                    </Show>
                </div>
                <Tabs
                    name="response"
                    label="Response sections"
                    value={section()}
                    onChange={setSection}
                    tabs={[
                        {id: 'body', label: 'Body'},
                        {id: 'headers', label: 'Headers'},
                        {id: 'cookies', label: 'Cookies'},
                        {id: 'tests', label: 'Tests', count: active().response?.tests},
                    ]}
                />
            </div>
            <div id="response-body" role="tabpanel" class="flex min-h-0 flex-1 flex-col overflow-auto" hidden={section() !== 'body'}>
                <Show when={active().response} fallback={<p class="m-auto text-faint select-text" data-menu="text">{active().note}</p>}>
                    {(response) => <ResponseBody response={response()}/>}
                </Show>
            </div>
            <div id="response-headers" role="tabpanel" class={empty} hidden={section() !== 'headers'}><p>No response headers to show.</p></div>
            <div id="response-cookies" role="tabpanel" class={empty} hidden={section() !== 'cookies'}><p>No cookies to show.</p></div>
            <div id="response-tests" role="tabpanel" class={empty} hidden={section() !== 'tests'}><p>No test details to show.</p></div>
        </section>
    );
}
